import com.cameraguard.app.*;
import com.sun.net.httpserver.HttpServer;
import org.json.*;
import java.net.InetSocketAddress;
import java.util.*;
import java.util.concurrent.*;

public class AgentTest {
    static int fails = 0;
    static void check(String n, boolean ok) { System.out.println((ok ? "✅ " : "❌ ") + n); if (!ok) fails++; }
    public static void main(String[] a) throws Exception {
        List<JSONObject> got = Collections.synchronizedList(new ArrayList<>());
        Queue<JSONArray> cmds = new ConcurrentLinkedQueue<>();
        cmds.add(new JSONArray("[{\"id\":\"c1\",\"kind\":\"scan\",\"payload\":{\"user\":\"u\",\"pass\":\"p\"}}]"));
        cmds.add(new JSONArray("[{\"id\":\"c2\",\"kind\":\"add_camera\",\"payload\":{\"ip\":\"192.168.1.9\",\"name\":\"الباب\"}}]"));
        cmds.add(new JSONArray("[{\"id\":\"c3\",\"kind\":\"add_camera\",\"payload\":{\"ip\":\"192.168.1.9\",\"name\":\"x\"}}]"));
        cmds.add(new JSONArray("[{\"id\":\"c5\",\"kind\":\"scan\",\"payload\":{\"ip\":\"192.168.1.64\"}}]"));
        cmds.add(new JSONArray("[{\"id\":\"c6\",\"kind\":\"scan\",\"payload\":{\"ip\":\"8.8.8.8\"}}]"));
        cmds.add(new JSONArray("[{\"id\":\"c7\",\"kind\":\"scan\",\"payload\":{\"ip\":\"10.0.5\"}}]"));
        cmds.add(new JSONArray("[{\"id\":\"c4\",\"kind\":\"zzz\",\"payload\":{}}]"));
        List<String> keys = Collections.synchronizedList(new ArrayList<>());
        HttpServer srv = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        srv.createContext("/", ex -> {
            JSONObject b = new JSONObject(new String(ex.getRequestBody().readAllBytes(), "UTF-8"));
            keys.add(ex.getRequestHeaders().getFirst("x-site-key")); got.add(b);
            JSONObject r = new JSONObject();
            if (b.getString("action").equals("poll")) { JSONArray c = cmds.poll(); r.put("commands", c == null ? new JSONArray() : c).put("interval", 2); }
            else r.put("ok", true);
            byte[] o = r.toString().getBytes("UTF-8"); ex.getResponseHeaders().add("Content-Type", "application/json"); ex.sendResponseHeaders(200, o.length); ex.getResponseBody().write(o); ex.close();
        });
        srv.start();
        String[] store = {"[]"}; List<String> hostsSeen = Collections.synchronizedList(new ArrayList<>());
        RtspScanner.Found f = new RtspScanner.Found(); f.ip = "192.168.1.9"; f.port = 554; f.status = "ready"; f.url = "rtsp://u:SECRET@192.168.1.9:554/s"; f.name = "Cam"; f.onvif = true;
        CloudAgent ag = new CloudAgent("http://127.0.0.1:" + srv.getAddress().getPort() + "/", "cgk_" + "a".repeat(30),
            new CloudAgent.Store() { public String load() { return store[0]; } public void save(String j) { store[0] = j; } },
            (u, p, h) -> { if (h == null) check("بيانات الدخول وصلت للمسح", u.equals("u") && p.equals("p")); else hostsSeen.add(h.size() + ":" + h.get(0)); return List.of(f); }, s -> System.out.println("log: " + s));
        for (int i = 0; i < 7; i++) { check("poll interval", ag.pollOnce() == 2); Thread.sleep(700); }
        Map<String, JSONObject> rep = new HashMap<>();
        for (JSONObject b : got) if (b.getString("action").equals("report")) rep.put(b.getString("id"), b);
        check("scan done بلا رابط", rep.get("c1").getString("status").equals("done") && !rep.get("c1").toString().contains("SECRET")
            && rep.get("c1").getJSONObject("result").getJSONArray("found").getJSONObject(0).getString("ip").equals("192.168.1.9"));
        check("إضافة", rep.get("c2").getJSONObject("result").optBoolean("ok") && store[0].contains("الباب") && store[0].contains("SECRET"));
        check("تكرار مرفوض", rep.get("c3").getJSONObject("result").getString("error").contains("مسبقًا"));
        check("عنوان واحد يُمسح وحده", hostsSeen.contains("1:192.168.1.64"));
        check("شبكة /24 من 3 خانات", hostsSeen.contains("254:10.0.5.1"));
        check("عنوان عام مرفوض", rep.get("c6").getJSONObject("result").getString("error").contains("الداخلية") && hostsSeen.size() == 2);
        check("أمر مجهول: error", rep.get("c4").getString("status").equals("error"));
        JSONObject lastPoll = null; for (JSONObject b : got) if (b.getString("action").equals("poll")) lastPoll = b;
        check("قائمة الكاميرات في poll بلا مصدر", lastPoll.getJSONArray("cameras").length() == 1 && !lastPoll.toString().contains("SECRET"));
        check("مفتاح الموقع في الترويسة", keys.stream().allMatch(k -> k.startsWith("cgk_")));
        srv.stop(0); System.exit(fails == 0 ? 0 : 1);
    }
}
