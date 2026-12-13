import socket, threading, discover as d

def fake(port_holder, mode):
    srv = socket.socket(); srv.bind(("127.0.0.1", 0)); srv.listen(8); port_holder.append(srv.getsockname()[1])
    def run():
        while True:
            try: c, _ = srv.accept()
            except OSError: return
            data = c.recv(2048).decode()
            line = data.split("\r\n")[0]
            if line.startswith("OPTIONS"): r = "RTSP/1.0 200 OK\r\nCSeq: 1\r\n\r\n"
            elif mode == "open": r = "RTSP/1.0 200 OK\r\n\r\n" if "/stream1" in line else "RTSP/1.0 404 Not Found\r\n\r\n"
            else: r = "RTSP/1.0 401 Unauthorized\r\n\r\n"
            c.sendall(r.encode()); c.close()
    threading.Thread(target=run, daemon=True).start()

res = []
def check(n, ok): res.append(ok); print(("✅" if ok else "❌"), n)

p1, p2 = [], []; fake(p1, "open"); fake(p2, "auth")
r = d.scan(hosts=["127.0.0.1"], ports=(p1[0],), wsd=None)
check("كاميرا مفتوحة: تُكتشف ومعها الرابط", len(r) == 1 and r[0]["status"] == "ready" and r[0]["url"].endswith("/stream1"))
r = d.scan(hosts=["127.0.0.1"], ports=(p2[0],), wsd=None)
check("تحتاج دخولًا: حالة login بلا رابط", r[0]["status"] == "login" and r[0]["url"] == "")
r = d.scan(hosts=["127.0.0.1"], ports=(p2[0],), user="admin", pw="p@ss/1", wsd=None, verify=lambda u: "p%40ss%2F1" in u and u.endswith("/stream1"))
check("مع كلمة سر صحيحة: رابط بمعرّف مشفّر", r[0]["status"] == "ready" and "admin:p%40ss%2F1@" in r[0]["url"])
r = d.scan(hosts=["127.0.0.1"], ports=(p2[0],), user="admin", pw="x", wsd=None, verify=lambda u: False)
check("كلمة سر خاطئة: badlogin", r[0]["status"] == "badlogin")
r = d.scan(hosts=["127.0.0.1"], ports=(1,), wsd=None)
check("لا كاميرا: قائمة فارغة", r == [])
r = d.scan(hosts=["8.8.8.8"], ports=(554,), wsd=None)
check("لا يفحص عناوين عامة", r == [])
check("is_private", d.is_private("192.168.1.5") and not d.is_private("1.1.1.1") and not d.is_private("x"))
import sys; sys.exit(0 if all(res) else 1)
