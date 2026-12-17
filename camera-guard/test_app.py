"""اختبار التطبيق كاملًا بنموذج كشف مزيَّف (بلا ultralytics) وفيديو مولَّد."""
import os, sys, tempfile, time
tmp = tempfile.mkdtemp()
os.environ.update(CG_DATA=tmp, CG_PASSWORD="pw123", CG_ALLOW_FILES="1")
import cv2, numpy as np
import app as m, worker, alarm

vid = os.path.join(tmp, "t.avi")
vw = cv2.VideoWriter(vid, cv2.VideoWriter_fourcc(*"MJPG"), 10, (640, 480))
for i in range(400): vw.write(np.full((480, 640, 3), 60, np.uint8))
vw.release()

# سيناريو مزيّف: شخص يأخذ من الرف ثم يخرج من الباب دون دفع (الزمن مزيّف: 0.25ث لكل إطار)
clock = {"t": 0.0}
worker.now = lambda: clock["t"]
def fake_sleep(s): pass
worker.sleep = fake_sleep
alarm.COOLDOWN = 0
played = []
alarm.play_siren = lambda s: played.append(1) or ["local"]

class T:  # يحاكي tensor
    def __init__(s, v): s.v = v
    def int(s): return s
    def tolist(s): return s.v
class R:
    def __init__(s, foot, wrist):
        x, y = foot
        s.boxes = type("B", (), {"id": T([1]), "xyxy": [T([x - 20, y - 100, x + 20, y])]})()
        s.keypoints = type("K", (), {"xy": [T([[0, 0]] * 9 + [list(wrist), list(wrist)])], "conf": [T([1] * 11)]})()
    def plot(s): return np.full((480, 640, 3), 60, np.uint8)
class Model:
    def __init__(s): s.n = 0
    def track(s, frame, **k):
        s.n += 1; clock["t"] += 0.25; n = s.n
        if n <= 8:  return [R((100, 300), (100, 300))]            # يده عند الرف (يسار الإطار)
        if n <= 12: return [R((300, 300), (500, 100))]            # يبتعد
        if n <= 14: return [R((320, 400), (500, 100))]            # قبل خط الباب (y=420)
        return [R((320, 460), (500, 100))]                        # تجاوز الباب
worker.load_model = lambda: Model()

c = m.app.test_client(); H = {"X-Requested-With": "cg"}
ok = lambda name, cond: (print("✅" if cond else "❌", name), cond)[1]
res = []
res.append(ok("بلا دخول = 401", c.get("/api/cameras").status_code == 401))
res.append(ok("كلمة خاطئة", c.post("/api/login", json={"password": "x"}, headers=H).status_code == 401))
res.append(ok("دخول", c.post("/api/login", json={"password": "pw123"}, headers=H).status_code == 200))
res.append(ok("CSRF بلا ترويسة", c.post("/api/cameras", json={}).status_code == 400))
res.append(ok("رابط سيئ مرفوض", c.post("/api/cameras", json={"name": "a", "source": "file:///etc/passwd"}, headers=H).status_code == 400))
res.append(ok("إضافة كاميرا", c.post("/api/cameras", json={"name": "الباب", "source": vid}, headers=H).status_code == 201))
cid = c.get("/api/cameras").json[0]["id"]
res.append(ok("بدء بلا مناطق مرفوض", c.post(f"/api/cameras/{cid}/start", headers=H).status_code == 400))
snap = c.get(f"/api/cameras/{cid}/snapshot")
res.append(ok("صورة الإعداد", snap.status_code == 200 and snap.data[:2] == b"\xff\xd8"))
zones = {"shelf": [[0, 0], [.4, 0], [.4, 1], [0, 1]], "checkout": [[.6, 0], [1, 0], [1, .5], [.6, .5]],
         "exit_line": [[0, .875], [1, .875]], "outside_point": [.5, .99]}
res.append(ok("مناطق غير صالحة", c.post(f"/api/cameras/{cid}/zones", json={"shelf": [[2, 2]]}, headers=H).status_code == 400))
res.append(ok("حفظ المناطق", c.post(f"/api/cameras/{cid}/zones", json=zones, headers=H).status_code == 200))
res.append(ok("تشغيل", c.post(f"/api/cameras/{cid}/start", headers=H).status_code == 200))
for _ in range(100):
    if c.get("/api/alerts").json["stats"]["total"]: break
    time.sleep(0.1)
al = c.get("/api/alerts").json
res.append(ok("أُنشئ إنذار", al["stats"]["total"] == 1))
res.append(ok("الصفارة تُشغَّل", len(played) >= 1))
a = al["items"][0]
res.append(ok("صورة الإنذار", c.get(f"/alerts/{a['id']}.jpg").status_code == 200))
res.append(ok("تصنيف", c.post(f"/api/alerts/{a['id']}/label", json={"label": "false"}, headers=H).status_code == 200
              and c.get("/api/alerts").json["stats"]["false"] == 1))
res.append(ok("مسار خبيث", c.get("/alerts/..%2Fsecret.key").status_code == 404))
res.append(ok("إعدادات", c.post("/api/settings", json={"auto_siren": False, "min_pickups": 2}, headers=H).status_code == 200
              and c.get("/api/settings").json["min_pickups"] == 2))
res.append(ok("رابط صفارة سيئ", c.post("/api/settings", json={"siren_url": "ftp://x"}, headers=H).status_code == 400))
res.append(ok("قائمة الكاميرات تخفي كلمة السر", "***" in (c.post("/api/cameras", json={"name": "b", "source": "rtsp://u:secret@1.2.3.4/s"}, headers=H) and str(c.get("/api/cameras").json))))
res.append(ok("إيقاف", c.post(f"/api/cameras/{cid}/stop", headers=H).status_code == 200))
res.append(ok("الصفحة الرئيسية", c.get("/").status_code == 200))
# ---- إشعارات الهاتف والعلامة ----
import notify, threading
while any("on_alert" in x.name for x in threading.enumerate()): time.sleep(0.1)   # انتهاء إشعار الإنذار الأول
sent = {"push": [], "tg": []}
notify.send_push = lambda p: sent["push"].append(p) or 1
notify.send_telegram = lambda s, text, jpg=None: sent["tg"].append((text, str(jpg))) or True
alarm.HOOKS[:] = [notify.on_alert, m.tv_hook]
res.append(ok("manifest بلا دخول", c.get("/manifest.webmanifest").json["dir"] == "rtl"))
res.append(ok("service worker بلا دخول", b"push" in c.get("/sw.js").data))
res.append(ok("أيقونة", c.get("/static/icon-192.png").status_code == 200))
res.append(ok("مفتاح VAPID", len(c.get("/api/push/key").json["key"]) > 80))
res.append(ok("اشتراك سيئ مرفوض", c.post("/api/push/subscribe", json={"endpoint": "http://x"}, headers=H).status_code == 400))
res.append(ok("اشتراك صالح", c.post("/api/push/subscribe", json={"endpoint": "https://push.example/abc", "keys": {"p256dh": "k", "auth": "a"}}, headers=H).status_code == 200 and len(notify.subs()) == 1))
res.append(ok("توكن سيئ", c.post("/api/settings", json={"telegram_token": "abc"}, headers=H).status_code == 400))
tok = "123456789:ABCdefGHIjklMNOpqrsTUVwxyz0123456789"
res.append(ok("حفظ تيليجرام والعلامة", c.post("/api/settings", json={"telegram_token": tok, "telegram_chat": "555666777", "brand": "حارس سالك"}, headers=H).status_code == 200))
res.append(ok("التوكن مخفي", c.get("/api/settings").json["telegram_token"] != tok and "سالك" in c.get("/manifest.webmanifest").json["name"]))
res.append(ok("إعادة الحفظ تُبقي التوكن", c.post("/api/settings", json={"telegram_token": c.get("/api/settings").json["telegram_token"]}, headers=H).status_code == 200 and m.settings()["telegram_token"] == tok))
c.post("/api/settings", json={"auto_siren": False, "min_pickups": 1}, headers=H)
cid2 = c.get("/api/cameras").json[0]["id"]; c.post(f"/api/cameras/{cid2}/start", headers=H)
for _ in range(100):
    if sent["push"] and sent["tg"]: break
    time.sleep(0.1)
res.append(ok("إشعار دفع عند الإنذار", len(sent["push"]) >= 1 and "الباب" in sent["push"][0]["body"] and "سالك" in sent["push"][0]["title"]))
res.append(ok("رسالة Telegram مع الصورة", len(sent["tg"]) >= 1 and sent["tg"][0][1].endswith(".jpg")))
res.append(ok("اختبار الإشعارات", c.post("/api/push/test", headers=H).json["devices"] == 1))
c.post(f"/api/cameras/{cid2}/stop", headers=H)
# ---- شاشة التلفاز (الفلاش) ----
import tv as tvm
TVC = m.app.test_client(); did = "a1b2c3d4e5f60718"
res.append(ok("معرّف شاشة سيئ", TVC.post("/api/tv/hello", json={"id": "../x"}).status_code == 400))
h = TVC.post("/api/tv/hello", json={"id": did, "name": "تلفاز الباب"}).json
code = h.get("code", "")
res.append(ok("الشاشة تظهر برمز ربط", h["paired"] is False and len(code) == 6 and code.isdigit()))
res.append(ok("state بلا رمز = 401", TVC.get("/api/tv/state").status_code == 401))
res.append(ok("stream بلا رمز = 401", TVC.get(f"/api/tv/stream/{cid2}").status_code == 401))
d = c.get("/api/tvdevices").json
res.append(ok("اكتشاف الشاشة بدون كشف الرمز", [x["id"] for x in d["found"]] == [did] and code not in str(d)))
res.append(ok("الاكتشاف يتطلب دخول الأدمن", m.app.test_client().get("/api/tvdevices").status_code == 401))
res.append(ok("رمز خاطئ", c.post("/api/tvdevices/pair", json={"id": did, "code": "000000" if code != "000000" else "111111"}, headers=H).status_code == 403))
res.append(ok("ربط بالرمز الصحيح", c.post("/api/tvdevices/pair", json={"id": did, "code": code}, headers=H).status_code == 200))
h2 = TVC.post("/api/tv/hello", json={"id": did, "name": "تلفاز الباب"}).json
tok = h2.get("token", "")
res.append(ok("الشاشة تستلم رمزها السري مرة واحدة", h2["paired"] and len(tok) > 20 and "token" not in TVC.post("/api/tv/hello", json={"id": did}, headers={"X-TV-Token": tok}).json))
res.append(ok("لا يُخزَّن الرمز السري نصًّا", tok not in open(os.path.join(tmp, "tv_devices.json")).read()))
st = TVC.get("/api/tv/state?since=0", headers={"X-TV-Token": tok})
res.append(ok("state بالرمز", st.status_code == 200 and st.json["brand"] and isinstance(st.json["cameras"], list)))
res.append(ok("إنذار الكاميرا وصل للشاشة", any(e["aid"] and "الباب" in e["camera"] for e in st.json["events"])))
aid_ = [e["aid"] for e in st.json["events"] if e["aid"]][0]
res.append(ok("صورة الإنذار للشاشة بالرمز", TVC.get(f"/api/tv/alert/{aid_}.jpg?tv={tok}").status_code == 200 and TVC.get(f"/api/tv/alert/{aid_}.jpg").status_code == 401))
c.post(f"/api/cameras/{cid2}/start", headers=H); time.sleep(0.5)
sr = TVC.get(f"/api/tv/stream/{cid2}?tv={tok}", buffered=False)
res.append(ok("بث الكاميرا للشاشة", sr.status_code == 200 and "multipart" in sr.content_type)); sr.close()
res.append(ok("اختبار الشاشات", c.post("/api/tvdevices/test", headers=H).status_code == 200
              and any(e["test"] for e in TVC.get("/api/tv/state?since=0", headers={"X-TV-Token": tok}).json["events"])))
res.append(ok("تظهر كمتصلة", c.get("/api/tvdevices").json["paired"][0]["online"] is True))
res.append(ok("إلغاء الربط", c.delete(f"/api/tvdevices/{did}", headers=H).status_code == 200
              and TVC.get("/api/tv/state", headers={"X-TV-Token": tok}).status_code == 401))
h3 = TVC.post("/api/tv/hello", json={"id": did}, headers={"X-TV-Token": tok}).json
res.append(ok("بعد الإلغاء تعود لشاشة الربط", h3["paired"] is False and "code" in h3))
tvm.unpaired[did]["tries"] = 5
res.append(ok("قفل بعد محاولات كثيرة", c.post("/api/tvdevices/pair", json={"id": did, "code": "x"}, headers=H).status_code == 403))
res.append(ok("صفحة التلفاز", TVC.get("/tv").status_code == 200 and "شاشة المراقبة".encode() in TVC.get("/tv").data))
c.post(f"/api/cameras/{cid2}/stop", headers=H)

# ---- cloud upload ----
import cloud as _cloud, http.server, threading as _th
_got = []
class _H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        n = int(self.headers["Content-Length"]); b = self.rfile.read(n)
        _got.append((self.headers["x-site-key"], self.headers["Content-Type"], b)); self.send_response(200); self.end_headers(); self.wfile.write(b"{}")
    def log_message(self,*a): pass
_srv = http.server.HTTPServer(("127.0.0.1", 0), _H); _th.Thread(target=_srv.serve_forever, daemon=True).start()
_s = {"cloud_url": f"http://127.0.0.1:{_srv.server_port}/", "cloud_key": "cgk_" + "a"*30}
import pathlib; _jp = pathlib.Path(tempfile.gettempdir()) / "t_cloud.jpg"; _jp.write_bytes(b"\xff\xd8\xff\xe0JPEGDATA")
_cloud.on_alert("x", "باب", str(_jp), _s); _cloud.heartbeat(_s)
assert _got[0][0] == _s["cloud_key"] and b"JPEGDATA" in _got[0][2] and "multipart" in _got[0][1], "cloud upload"
assert b"heartbeat" in _got[1][2]
_cloud.on_alert("x", "c", str(_jp), {"cloud_url": "", "cloud_key": ""}); assert len(_got) == 2
print("cloud OK")


# ---- discover endpoint ----
import discover as _d, time as _t
_d.scan = lambda hosts=None, user="", pw="", progress=None, **k: [{"ip": "192.168.1.9", "port": 554, "status": "ready", "url": "rtsp://192.168.1.9:554/stream1", "onvif": True, "name": "Cam"}]
_c = m.app.test_client()
_c.post("/api/login", json={"password": m.PASSWORD}, headers={"X-Requested-With": "cg"})
assert _c.post("/api/discover", json={"ip": "8.8.8.8"}, headers={"X-Requested-With": "cg"}).status_code == 400
if _d.local_net():
    assert _c.post("/api/discover", json={}, headers={"X-Requested-With": "cg"}).status_code == 200
    for _ in range(50):
        s = _c.get("/api/discover").get_json()
        if not s["running"]: break
        _t.sleep(.1)
    assert s["found"][0]["url"].endswith("/stream1")
else:
    assert _c.post("/api/discover", json={"ip": "192.168.1.9"}, headers={"X-Requested-With": "cg"}).status_code == 200
    for _ in range(50):
        s = _c.get("/api/discover").get_json()
        if not s["running"]: break
        _t.sleep(.1)
    assert s["found"][0]["url"].endswith("/stream1")
assert _c.get("/api/discover").status_code == 200
print("discover OK")


# ---- cloud commands (scan/add) ----
import json as _j
_d.scan = lambda hosts=None, user="", pw="", progress=None, **k: [{"ip": "192.168.1.9", "port": 554, "status": "ready", "url": "rtsp://u:SECRET@192.168.1.9:554/s", "onvif": True, "name": "Cam"}]
_reports = []; _cmds = [[{"id": "c1", "kind": "scan", "payload": {"user": "u", "pass": "p"}}], [{"id": "c2", "kind": "add_camera", "payload": {"ip": "192.168.1.9", "name": "الباب"}}], [{"id": "c3", "kind": "add_camera", "payload": {"ip": "192.168.1.9", "name": "x"}}], [{"id": "c4", "kind": "bogus", "payload": {}}]]
def _fake_post(s, body, timeout=15):
    if body["action"] == "poll": assert isinstance(body["cameras"], list); return {"commands": _cmds.pop(0), "interval": 2}
    _reports.append(body); return {"ok": True}
_cloud.post_json = _fake_post
_s2 = {"cloud_url": "https://x", "cloud_key": "cgk_" + "a"*30}
for _ in range(4):
    assert _cloud.poll_once(_s2, m.cloud_cameras) == 2
    _t.sleep(.5)
_r = {x["id"]: x for x in _reports}
assert _r["c1"]["status"] == "done" and _r["c1"]["result"]["found"][0]["ip"] == "192.168.1.9" and "url" not in _r["c1"]["result"]["found"][0], _r
assert "SECRET" not in _j.dumps(_r["c1"])
assert _r["c2"]["status"] == "done" and _r["c2"]["result"]["ok"], _r["c2"]
assert "مضافة" in _r["c3"]["result"]["error"], _r["c3"]
assert _r["c4"]["status"] == "error"
assert any(c["name"] == "الباب" and "SECRET" in c["source"] for c in m.cameras())
print("cloud commands OK")

# ---------- كاميرا الهاتف (push) ----------
_pc = c.post("/api/cameras/phone", json={"name": "هاتف الباب"}, headers=H)
res.append(ok("إنشاء كاميرا هاتف", _pc.status_code == 201 and "/phone?t=" in _pc.json["link"]))
_token = _pc.json["link"].split("t=")[1]
_c2 = m.app.test_client()  # بلا جلسة دخول: يحاكي متصفح الهاتف
res.append(ok("صفحة الهاتف بلا دخول", _c2.get(f"/phone?t={_token}").status_code == 200))
_ok2, _buf2 = cv2.imencode(".jpg", np.full((80, 120, 3), 50, np.uint8))
res.append(ok("إرسال صورة بلا دخول", _c2.post(f"/cam/push/{_token}", data=_buf2.tobytes(),
            content_type="image/jpeg").status_code == 200))
res.append(ok("رفض غير JPEG", _c2.post(f"/cam/push/{_token}", data=b"not a jpeg",
            content_type="image/jpeg").status_code == 400))
_pcid = next(x["id"] for x in c.get("/api/cameras", headers=H).json if x["name"] == "هاتف الباب")
_snap2 = c.get(f"/api/cameras/{_pcid}/snapshot")
res.append(ok("صورة إعداد كاميرا الهاتف", _snap2.status_code == 200 and _snap2.data[:2] == b"\xff\xd8"))

sys.exit(0 if all(res) else 1)
