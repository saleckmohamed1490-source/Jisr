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
alarm.HOOKS[:] = [notify.on_alert]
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
sys.exit(0 if all(res) else 1)
