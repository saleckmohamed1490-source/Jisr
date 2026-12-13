package com.cameraguard.app;

import java.io.InputStream;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;

/** البحث عن كاميرات الشبكة المحلية (مكافئ discover.py): ONVIF WS-Discovery + منفذ RTSP + المسارات الشائعة.
 *  جافا صرفة (بلا اعتماد على أندرويد) ليُختبر على JVM. لا يُجرَّب إلا عناوين خاصة، ولا تُخمَّن كلمات مرور. */
public class RtspScanner {
    public static class Found {
        public String ip, name = "", status, url = "";
        public int port;
        public boolean onvif;
    }

    static final int[] PORTS = {554, 8554};
    static final String[] PATHS = {"/", "/stream1", "/live/ch0", "/Streaming/Channels/101", "/h264/ch1/main/av_stream",
            "/cam/realmonitor?channel=1&subtype=0", "/11", "/onvif1", "/live", "/ch0_0.264",
            "/user=admin_password=_channel=1_stream=0.sdp", "/video1", "/h264Preview_01_main"};

    public static boolean isPrivate(String ip) {
        try {
            if (!ip.matches("\\d{1,3}(\\.\\d{1,3}){3}")) return false;
            InetAddress a = InetAddress.getByName(ip);
            return a.isSiteLocalAddress() || a.isLoopbackAddress();
        } catch (Exception e) { return false; }
    }

    /** عناوين الشبكة /24 لأول واجهة خاصة. */
    public static List<String> localHosts() {
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) {
                        String[] p = a.getHostAddress().split("\\.");
                        List<String> out = new ArrayList<>();
                        for (int i = 1; i < 255; i++) out.add(p[0] + "." + p[1] + "." + p[2] + "." + i);
                        return out;
                    }
                }
            }
        } catch (Exception ignored) { }
        return new ArrayList<>();
    }

    /** ONVIF WS-Discovery: ip -> name. (على أندرويد يلزم MulticastLock.) */
    public static Map<String, String> wsd(int timeoutMs) {
        Map<String, String> found = new LinkedHashMap<>();
        String msg = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><e:Envelope xmlns:e=\"http://www.w3.org/2003/05/soap-envelope\" "
                + "xmlns:w=\"http://schemas.xmlsoap.org/ws/2004/08/addressing\" xmlns:d=\"http://schemas.xmlsoap.org/ws/2005/04/discovery\">"
                + "<e:Header><w:MessageID>uuid:" + UUID.randomUUID() + "</w:MessageID><w:To>urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To>"
                + "<w:Action>http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action></e:Header>"
                + "<e:Body><d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe></e:Body></e:Envelope>";
        try (DatagramSocket s = new DatagramSocket()) {
            s.setSoTimeout(500);
            byte[] b = msg.getBytes(StandardCharsets.UTF_8);
            s.send(new DatagramPacket(b, b.length, InetAddress.getByName("239.255.255.250"), 3702));
            long end = System.currentTimeMillis() + timeoutMs;
            byte[] buf = new byte[65535];
            Pattern nm = Pattern.compile("onvif://www\\.onvif\\.org/(?:name|hardware)/([^\\s<]+)");
            while (System.currentTimeMillis() < end) {
                try {
                    DatagramPacket p = new DatagramPacket(buf, buf.length);
                    s.receive(p);
                    String t = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                    Matcher m = nm.matcher(t);
                    found.put(p.getAddress().getHostAddress(), m.find() ? m.group(1).replace("%20", " ") : "");
                } catch (SocketTimeoutException ignored) { }
            }
        } catch (Exception ignored) { }
        return found;
    }

    static boolean portOpen(String ip, int port, int ms) {
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(ip, port), ms);
            return true;
        } catch (Exception e) { return false; }
    }

    /** رد RTSP: رمز الحالة + ترويسة WWW-Authenticate (إن وُجدت). */
    static class Resp { int code; String auth = ""; }

    static Resp rtsp(String ip, int port, String method, String path, String authHeader) {
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(ip, port), 2000);
            s.setSoTimeout(2000);
            String req = method + " rtsp://" + ip + ":" + port + path + " RTSP/1.0\r\nCSeq: 1\r\nUser-Agent: cg\r\nAccept: application/sdp\r\n"
                    + (authHeader != null ? "Authorization: " + authHeader + "\r\n" : "") + "\r\n";
            s.getOutputStream().write(req.getBytes(StandardCharsets.ISO_8859_1));
            InputStream in = s.getInputStream();
            byte[] buf = new byte[4096];
            int n = in.read(buf);
            if (n <= 0) return null;
            String d = new String(buf, 0, n, StandardCharsets.ISO_8859_1);
            Matcher m = Pattern.compile("^RTSP/1\\.\\d (\\d{3})").matcher(d);
            if (!m.find()) return null;
            Resp r = new Resp();
            r.code = Integer.parseInt(m.group(1));
            Matcher a = Pattern.compile("(?im)^WWW-Authenticate:\\s*(.+)$").matcher(d);
            StringBuilder all = new StringBuilder();
            while (a.find()) all.append(a.group(1).trim()).append("\n");
            r.auth = all.toString();
            return r;
        } catch (Exception e) { return null; }
    }

    static String md5(String s) throws Exception {
        byte[] d = MessageDigest.getInstance("MD5").digest(s.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte x : d) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    /** يبني ترويسة Authorization من تحدّي الكاميرا (Digest مفضّل، وإلا Basic). */
    static String authFor(String challenge, String user, String pass, String method, String uri) throws Exception {
        for (String line : challenge.split("\n")) {
            if (line.toLowerCase().startsWith("digest")) {
                String realm = param(line, "realm"), nonce = param(line, "nonce");
                String ha1 = md5(user + ":" + realm + ":" + pass), ha2 = md5(method + ":" + uri);
                String resp = md5(ha1 + ":" + nonce + ":" + ha2);
                return "Digest username=\"" + user + "\", realm=\"" + realm + "\", nonce=\"" + nonce + "\", uri=\"" + uri + "\", response=\"" + resp + "\"";
            }
        }
        if (challenge.toLowerCase().contains("basic"))
            return "Basic " + Base64.getEncoder().encodeToString((user + ":" + pass).getBytes(StandardCharsets.UTF_8));
        return null;
    }

    static String param(String line, String k) {
        Matcher m = Pattern.compile(k + "=\"([^\"]*)\"").matcher(line);
        return m.find() ? m.group(1) : "";
    }

    static String enc(String s) {
        try { return URLEncoder.encode(s, "UTF-8").replace("+", "%20"); } catch (Exception e) { return s; }
    }

    static Found probe(String ip, int port, String user, String pass) {
        if (rtsp(ip, port, "OPTIONS", "/", null) == null) return null;
        List<String> p401 = new ArrayList<>();
        String challenge = "";
        for (String p : PATHS) {
            Resp r = rtsp(ip, port, "DESCRIBE", p, null);
            if (r == null) continue;
            Found f = new Found(); f.ip = ip; f.port = port;
            if (r.code == 200) { f.status = "ready"; f.url = "rtsp://" + ip + ":" + port + p; return f; }
            if (r.code == 401 || r.code == 403) { p401.add(p); if (challenge.isEmpty()) challenge = r.auth; }
        }
        Found f = new Found(); f.ip = ip; f.port = port;
        if (p401.isEmpty()) { f.status = "unknown"; return f; }
        if (user == null || user.isEmpty()) { f.status = "login"; return f; }
        for (String p : p401) {
            try {
                String uri = "rtsp://" + ip + ":" + port + p;
                Resp first = rtsp(ip, port, "DESCRIBE", p, null);       // نونس جديد لكل محاولة
                String hdr = authFor(first != null ? first.auth : challenge, user, pass, "DESCRIBE", uri);
                if (hdr == null) continue;
                Resp r = rtsp(ip, port, "DESCRIBE", p, hdr);
                if (r != null && r.code == 200) {
                    f.status = "ready"; f.url = "rtsp://" + enc(user) + ":" + enc(pass) + "@" + ip + ":" + port + p; return f;
                }
            } catch (Exception ignored) { }
        }
        f.status = "badlogin";
        return f;
    }

    public interface Progress { void on(int done, int total); }

    /** hosts=null ⇒ شبكة الجهاز. wsdMs=0 ⇒ بلا WS-Discovery. */
    public static List<Found> scan(List<String> hosts, int[] ports, String user, String pass, int wsdMs, Progress prog) {
        Map<String, String> onvif = wsdMs > 0 ? wsd(wsdMs) : new HashMap<>();
        if (hosts == null) hosts = localHosts();
        List<String> hs = new ArrayList<>();
        for (String h : hosts) if (isPrivate(h)) hs.add(h);
        ExecutorService ex = Executors.newFixedThreadPool(48);
        Map<String, Integer> open = new ConcurrentHashMap<>();
        List<Future<?>> fs = new ArrayList<>();
        final int total = hs.size();
        final int[] done = {0};
        for (String h : hs) fs.add(ex.submit(() -> {
            for (int pt : ports) if (portOpen(h, pt, 500)) { open.put(h, pt); break; }
            synchronized (done) { done[0]++; if (prog != null) prog.on(done[0], total); }
        }));
        for (Future<?> f : fs) try { f.get(); } catch (Exception ignored) { }
        List<Found> out = new ArrayList<>();
        List<Future<Found>> pf = new ArrayList<>();
        for (Map.Entry<String, Integer> e : open.entrySet()) pf.add(ex.submit(() -> probe(e.getKey(), e.getValue(), user, pass)));
        for (Future<Found> f : pf) try { Found r = f.get(); if (r != null) out.add(r); } catch (Exception ignored) { }
        ex.shutdown();
        for (Found f : out) { f.onvif = onvif.containsKey(f.ip); f.name = onvif.getOrDefault(f.ip, ""); }
        for (Map.Entry<String, String> e : onvif.entrySet()) {
            boolean have = false; for (Found f : out) if (f.ip.equals(e.getKey())) have = true;
            if (!have && isPrivate(e.getKey()) && (hs.isEmpty() || hs.contains(e.getKey()))) {
                Found f = new Found(); f.ip = e.getKey(); f.port = 0; f.status = "unknown"; f.onvif = true; f.name = e.getValue(); out.add(f);
            }
        }
        out.sort(Comparator.comparingLong(f -> ipNum(f.ip)));
        return out;
    }

    static long ipNum(String ip) {
        long n = 0; for (String p : ip.split("\\.")) n = n * 256 + Integer.parseInt(p); return n;
    }
}
