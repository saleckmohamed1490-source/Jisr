package com.cameraguard.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.*;

/** وكيل الهاتف: يستعلم من السحابة وينفّذ أوامر الموقع (بحث عن الكاميرات / إضافة كاميرا).
 *  جافا بلا اعتماد على أندرويد (التخزين عبر واجهة) ليُختبر على JVM. */
public class CloudAgent {
    /** تخزين الكاميرات المضافة (JSON: [{id,name,source}]). */
    public interface Store { String load(); void save(String json); }
    public interface Scan { List<RtspScanner.Found> run(String user, String pass, List<String> hosts); }
    public interface Log { void i(String s); }

    private final String url, key;
    private final Store store;
    private final Scan scan;
    private final Log log;
    private volatile boolean running = true;
    private final Map<String, RtspScanner.Found> last = new HashMap<>();
    public volatile String state = "بدء";

    public CloudAgent(String url, String key, Store store, Scan scan, Log log) {
        this.url = url; this.key = key; this.store = store; this.scan = scan; this.log = log;
    }

    public void stop() { running = false; }

    JSONObject post(JSONObject body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setRequestMethod("POST");
        c.setConnectTimeout(10000); c.setReadTimeout(20000);
        c.setRequestProperty("Content-Type", "application/json");
        c.setRequestProperty("x-site-key", key);
        c.setDoOutput(true);
        c.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));
        InputStream in = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[4096]; int n;
        while (in != null && (n = in.read(b)) > 0) o.write(b, 0, n);
        if (c.getResponseCode() >= 400) throw new Exception("HTTP " + c.getResponseCode() + " " + o.toString("UTF-8"));
        return new JSONObject(o.size() == 0 ? "{}" : o.toString("UTF-8"));
    }

    JSONArray cameras() throws Exception {
        JSONArray src = new JSONArray(store.load()), out = new JSONArray();
        for (int i = 0; i < src.length(); i++) {
            JSONObject c = src.getJSONObject(i);
            out.put(new JSONObject().put("id", c.getString("id")).put("name", c.getString("name"))
                    .put("enabled", false).put("status", "محفوظة").put("zones", false));
        }
        return out;
    }

    /** استعلام واحد؛ يرجع الفاصل (ثوانٍ) قبل التالي. */
    public int pollOnce() throws Exception {
        JSONObject r = post(new JSONObject().put("action", "poll").put("cameras", cameras()));
        JSONArray cmds = r.optJSONArray("commands");
        for (int i = 0; cmds != null && i < cmds.length(); i++) {
            final JSONObject cmd = cmds.getJSONObject(i);
            Thread t = new Thread(() -> run(cmd), "cg-cmd");
            t.setDaemon(true); t.start();
        }
        state = "متصل";
        return Math.max(1, Math.min(60, r.optInt("interval", 15)));
    }

    void run(JSONObject cmd) {
        JSONObject res; String status = "done";
        try {
            String kind = cmd.getString("kind");
            JSONObject p = cmd.optJSONObject("payload");
            if (p == null) p = new JSONObject();
            if (kind.equals("scan")) res = doScan(p);
            else if (kind.equals("add_camera")) res = doAdd(p);
            else { res = new JSONObject().put("error", "أمر غير مدعوم"); status = "error"; }
        } catch (Exception e) {
            log.i("command failed: " + e);
            res = new JSONObject(); status = "error";
            try { res.put("error", "فشل التنفيذ"); } catch (Exception ignored) { }
        }
        for (int i = 0; i < 3; i++) {
            try {
                post(new JSONObject().put("action", "report").put("id", cmd.optString("id")).put("status", status).put("result", res));
                return;
            } catch (Exception e) { log.i("report failed: " + e); try { Thread.sleep(2000); } catch (InterruptedException ie) { return; } }
        }
    }

    JSONObject doScan(JSONObject p) throws Exception {
        state = "يبحث عن الكاميرات…";
        List<String> hosts = null;
        String ip = p.optString("ip", "").trim();
        if (!ip.isEmpty()) {
            hosts = new java.util.ArrayList<>();
            if (ip.matches("\\d{1,3}(\\.\\d{1,3}){3}")) hosts.add(ip);
            else if (ip.matches("\\d{1,3}(\\.\\d{1,3}){2}")) for (int i = 1; i < 255; i++) hosts.add(ip + "." + i);
            else return new JSONObject().put("error", "عنوان غير صالح");
            if (hosts.isEmpty() || !RtspScanner.isPrivate(hosts.get(0))) return new JSONObject().put("error", "مسموح بعناوين الشبكة الداخلية فقط");
        }
        List<RtspScanner.Found> found = scan.run(p.optString("user", ""), p.optString("pass", ""), hosts);
        synchronized (last) { last.clear(); for (RtspScanner.Found f : found) last.put(f.ip, f); }
        JSONArray arr = new JSONArray();
        for (RtspScanner.Found f : found)       // لا روابط ولا كلمات سر تخرج من الهاتف
            arr.put(new JSONObject().put("ip", f.ip).put("port", f.port).put("status", f.status).put("name", f.name).put("onvif", f.onvif));
        state = "متصل";
        return new JSONObject().put("found", arr);
    }

    JSONObject doAdd(JSONObject p) throws Exception {
        RtspScanner.Found f; synchronized (last) { f = last.get(p.optString("ip")); }
        String name = p.optString("name", "").trim();
        if (f == null || f.url.isEmpty()) return new JSONObject().put("error", "أعد البحث أولًا");
        if (name.isEmpty()) return new JSONObject().put("error", "اكتب اسم الكاميرا");
        JSONArray cams = new JSONArray(store.load());
        for (int i = 0; i < cams.length(); i++)
            if (cams.getJSONObject(i).getString("source").equals(f.url)) return new JSONObject().put("error", "الكاميرا مضافة مسبقًا");
        byte[] id = new byte[4]; new SecureRandom().nextBytes(id);
        StringBuilder sb = new StringBuilder(); for (byte x : id) sb.append(String.format("%02x", x));
        cams.put(new JSONObject().put("id", sb.toString()).put("name", name.length() > 60 ? name.substring(0, 60) : name).put("source", f.url));
        store.save(cams.toString());
        return new JSONObject().put("ok", true).put("name", name);
    }

    /** حلقة الاستعلام (تُشغَّل في خيط). */
    public void loop() {
        int wait = 15;
        while (running) {
            try { wait = pollOnce(); }
            catch (Exception e) { state = "غير متصل"; log.i("poll failed: " + e); wait = 15; }
            try { Thread.sleep(wait * 1000L); } catch (InterruptedException e) { return; }
        }
    }
}
