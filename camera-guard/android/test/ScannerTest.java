import com.cameraguard.app.RtspScanner;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;

public class ScannerTest {
    static String md5(String s) throws Exception { StringBuilder b = new StringBuilder(); for (byte x : MessageDigest.getInstance("MD5").digest(s.getBytes())) b.append(String.format("%02x", x)); return b.toString(); }
    static int fake(String mode) throws Exception {
        ServerSocket ss = new ServerSocket(0, 8, InetAddress.getByName("127.0.0.1"));
        new Thread(() -> { while (true) try (Socket c = ss.accept()) {
            byte[] buf = new byte[4096]; int n = c.getInputStream().read(buf); String d = new String(buf, 0, Math.max(n, 0));
            String line = d.split("\r\n")[0]; String r;
            if (line.startsWith("OPTIONS")) r = "RTSP/1.0 200 OK\r\nCSeq: 1\r\n\r\n";
            else if (mode.equals("open")) r = line.contains("/stream1") ? "RTSP/1.0 200 OK\r\n\r\n" : "RTSP/1.0 404 Not Found\r\n\r\n";
            else if (mode.equals("digest")) {
                String uri = line.split(" ")[1];
                String exp = md5(md5("admin:cam:p@ss/1") + ":N0NCE:" + md5("DESCRIBE:" + uri));
                r = d.contains("response=\"" + exp + "\"") && d.contains("username=\"admin\"") ? "RTSP/1.0 200 OK\r\n\r\n"
                    : "RTSP/1.0 401 Unauthorized\r\nWWW-Authenticate: Digest realm=\"cam\", nonce=\"N0NCE\"\r\n\r\n";
            } else if (mode.equals("basic")) {
                String exp = Base64.getEncoder().encodeToString("u:pw".getBytes());
                r = d.contains("Authorization: Basic " + exp) ? "RTSP/1.0 200 OK\r\n\r\n" : "RTSP/1.0 401 Unauthorized\r\nWWW-Authenticate: Basic realm=\"x\"\r\n\r\n";
            } else r = "RTSP/1.0 401 Unauthorized\r\n\r\n";
            c.getOutputStream().write(r.getBytes());
        } catch (Exception e) { } }).start();
        return ss.getLocalPort();
    }
    static int fails = 0;
    static void check(String n, boolean ok) { System.out.println((ok ? "✅ " : "❌ ") + n); if (!ok) fails++; }
    public static void main(String[] a) throws Exception {
        List<String> h = Arrays.asList("127.0.0.1");
        List<RtspScanner.Found> r = RtspScanner.scan(h, new int[]{fake("open")}, "", "", 0, null);
        check("مفتوحة", r.size() == 1 && r.get(0).status.equals("ready") && r.get(0).url.endsWith("/stream1"));
        int pd = fake("digest");
        r = RtspScanner.scan(h, new int[]{pd}, "", "", 0, null);
        check("Digest بلا بيانات: login", r.get(0).status.equals("login") && r.get(0).url.isEmpty());
        r = RtspScanner.scan(h, new int[]{pd}, "admin", "p@ss/1", 0, null);
        check("Digest ببيانات صحيحة", r.get(0).status.equals("ready") && r.get(0).url.contains("admin:p%40ss%2F1@"));
        r = RtspScanner.scan(h, new int[]{pd}, "admin", "wrong", 0, null);
        check("Digest خاطئة: badlogin", r.get(0).status.equals("badlogin"));
        r = RtspScanner.scan(h, new int[]{fake("basic")}, "u", "pw", 0, null);
        check("Basic", r.get(0).status.equals("ready"));
        r = RtspScanner.scan(h, new int[]{1}, "", "", 0, null);
        check("لا كاميرا", r.isEmpty());
        r = RtspScanner.scan(Arrays.asList("8.8.8.8"), new int[]{554}, "", "", 0, null);
        check("لا عناوين عامة", r.isEmpty());
        check("isPrivate", RtspScanner.isPrivate("192.168.1.5") && !RtspScanner.isPrivate("1.1.1.1") && !RtspScanner.isPrivate("x"));
        System.exit(fails == 0 ? 0 : 1);
    }
}
