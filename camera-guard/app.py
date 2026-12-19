#!/usr/bin/env python3
"""تطبيق Vigil: إدارة الكاميرات والمناطق والإنذارات من المتصفح."""
import hmac, json, os, re, secrets, threading, time
from pathlib import Path

from flask import Flask, Response, jsonify, request, send_from_directory, session

import alarm, camsrc, cloud, discover, notify, pushcam, tv, worker

BASE = Path(__file__).resolve().parent
DATA = Path(os.environ.get("CG_DATA", BASE / "data")); DATA.mkdir(parents=True, exist_ok=True)
alarm.OUT = DATA / "alerts"; alarm.OUT.mkdir(exist_ok=True)
notify.init(DATA); tv.init(DATA)
def tv_hook(aid, cam, jpg, s): tv.push_event(cam, aid)
alarm.HOOKS += [notify.on_alert, tv_hook, cloud.on_alert]
NO_LOGIN = True   # لا يوجد طلب كلمة مرور إطلاقًا — بطلب صريح من صاحب الجهاز
PASSWORD = None
ALLOW_FILES = os.environ.get("CG_ALLOW_FILES") == "1"      # للتجربة بملف فيديو فقط
PORT = int(os.environ.get("PORT", 8080))
PORT_HTTPS = int(os.environ.get("PORT_HTTPS", 8443))       # لرابط كاميرا الهاتف: المتصفحات (خصوصًا آيفون) تمنع الكاميرا على http عبر الشبكة المحلية

app = Flask(__name__, static_folder=str(BASE / "static"), static_url_path="/static")
sk = DATA / "secret.key"
if not sk.exists(): sk.write_text(secrets.token_hex(32))
app.secret_key = sk.read_text()
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Strict", MAX_CONTENT_LENGTH=1 << 20)

DEFAULTS = {"auto_siren": True, "siren_url": "", "pick_seconds": 0.8, "pay_seconds": 3.0, "min_pickups": 1,
            "brand": "Vigil", "telegram_token": "", "telegram_chat": "", "telegram_photo": True,
            "cloud_url": "", "cloud_key": ""}
MASK = "••••••"
lock = threading.RLock()
workers: dict = {}
fails = {"n": 0, "until": 0.0}


def jload(name, default):
    p = DATA / name
    return json.loads(p.read_text()) if p.exists() else default


def jsave(name, obj):
    (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1))


def settings():
    return {**DEFAULTS, **jload("settings.json", {})}


def cameras():
    return jload("cameras.json", [])


def mask(src):
    return re.sub(r"://[^/@]*@", "://***@", src)


@app.before_request
def guard():
    if NO_LOGIN:
        return
    open_paths = ("/", "/tv", "/phone", "/api/login", "/sw.js", "/manifest.webmanifest")
    if request.path in open_paths or request.path.startswith(("/static/", "/api/tv/", "/cam/push/")):
        return                                    # /api/tv/* و /cam/push/* تتحقق برمزها الخاص بنفسها
    if not session.get("ok"):
        return jsonify(error="unauthorized"), 401
    if request.method in ("POST", "DELETE") and request.headers.get("X-Requested-With") != "cg":
        return jsonify(error="bad request"), 400          # حماية CSRF بسيطة


@app.post("/api/login")
def login():
    if NO_LOGIN:
        session["ok"] = True
        return jsonify(ok=True)
    if time.time() < fails["until"]:
        return jsonify(error="محاولات كثيرة، انتظر قليلًا"), 429
    pw = str((request.get_json(silent=True) or {}).get("password", "")).strip()
    pw = pw.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789"))
    try:
        ok = hmac.compare_digest(pw, PASSWORD)
    except TypeError:
        ok = False
    if ok:
        session["ok"] = True; fails["n"] = 0
        return jsonify(ok=True)
    fails["n"] += 1
    if fails["n"] >= 5: fails["until"] = time.time() + 30; fails["n"] = 0
    return jsonify(error="كلمة المرور خاطئة"), 401


# ---------- الكاميرات ----------
def find(cid):
    return next((c for c in cameras() if c["id"] == cid), None)


def start_worker(cam):
    stop_worker(cam["id"])
    w = worker.CameraWorker(cam, settings); workers[cam["id"]] = w; w.start()


def stop_worker(cid):
    w = workers.pop(cid, None)
    if w: w.stop()


@app.get("/api/cameras")
def list_cameras():
    out = []
    for c in cameras():
        w = workers.get(c["id"])
        out.append({"id": c["id"], "name": c["name"], "source": mask(c["source"]), "enabled": c.get("enabled", False),
                    "has_zones": bool(c.get("zones")), "status": w.status if w else "متوقف",
                    "people": w.people if w else 0, "alarms": w.alarms if w else 0})
    return jsonify(out)


@app.post("/api/cameras")
def add_camera():
    j = request.get_json(silent=True) or {}
    name, src = str(j.get("name", "")).strip()[:60], str(j.get("source", "")).strip()
    ok = re.fullmatch(r"\d+|rtsps?://\S+|https?://\S+", src) or (ALLOW_FILES and os.path.isfile(src))
    if not name or not ok:
        return jsonify(error="اكتب اسمًا ورابطًا صحيحًا (rtsp:// أو http:// أو رقم الكاميرا)"), 400
    with lock:
        cams = cameras()
        cams.append({"id": secrets.token_hex(4), "name": name, "source": src, "enabled": False, "zones": None})
        jsave("cameras.json", cams)
    return jsonify(ok=True), 201


@app.post("/api/cameras/phone")
def add_phone_camera():
    """كاميرا هاتف: يفتح المستخدم رابطًا من متصفح الهاتف فيرسل الصور عبر الواي فاي،
    دون أي تطبيق أو رابط RTSP. مصدرها الداخلي push:<رمز عشوائي خاص بها>."""
    j = request.get_json(silent=True) or {}
    name = str(j.get("name", "")).strip()[:60]
    if not name:
        return jsonify(error="اكتب اسم الكاميرا"), 400
    token = pushcam.new_token()
    with lock:
        cams = cameras()
        cams.append({"id": secrets.token_hex(4), "name": name, "source": f"push:{token}", "enabled": False, "zones": None})
        jsave("cameras.json", cams)
    if request.headers.get("X-Forwarded-Proto", request.scheme) == "https":
        link = f"https://{request.host}/phone?t={token}"   # موقع منشور: https جاهزة من المضيف نفسه
    else:
        host = (discover.local_ip() or request.host.split(":")[0])
        link = f"https://{host}:{PORT_HTTPS}/phone?t={token}"
    return jsonify(ok=True, link=link), 201


@app.delete("/api/cameras/<cid>")
def del_camera(cid):
    with lock:
        stop_worker(cid)
        jsave("cameras.json", [c for c in cameras() if c["id"] != cid])
    return jsonify(ok=True)


def _num_pts(v, n=None):
    try:
        ok = isinstance(v, list) and (n is None and len(v) >= 3 or len(v) == n) and all(
            len(p) == 2 and all(isinstance(x, (int, float)) and 0 <= x <= 1 for x in p) for p in v)
    except TypeError:
        ok = False
    return ok


@app.post("/api/cameras/<cid>/zones")
def set_zones(cid):
    z = request.get_json(silent=True) or {}
    if not (_num_pts(z.get("shelf")) and _num_pts(z.get("checkout")) and _num_pts(z.get("exit_line"), 2)
            and _num_pts([z.get("outside_point")], 1)):
        return jsonify(error="المناطق غير مكتملة"), 400
    z = {k: z[k] for k in ("shelf", "checkout", "exit_line", "outside_point")}
    with lock:
        cams = cameras(); cam = next((c for c in cams if c["id"] == cid), None)
        if not cam: return jsonify(error="not found"), 404
        cam["zones"] = z; jsave("cameras.json", cams)
        if cid in workers: start_worker(cam)
    return jsonify(ok=True)


@app.get("/api/cameras/<cid>/zones")
def get_zones(cid):
    c = find(cid)
    return jsonify(c.get("zones") if c else None)


@app.post("/api/cameras/<cid>/<action>")
def toggle(cid, action):
    if action not in ("start", "stop"): return jsonify(error="bad action"), 404
    with lock:
        cams = cameras(); cam = next((c for c in cams if c["id"] == cid), None)
        if not cam: return jsonify(error="not found"), 404
        if action == "start":
            if not cam.get("zones"): return jsonify(error="حدّد المناطق أولًا"), 400
            start_worker(cam)
        else:
            stop_worker(cid)
        cam["enabled"] = action == "start"; jsave("cameras.json", cams)
    return jsonify(ok=True)


@app.get("/api/cameras/<cid>/snapshot")
def snapshot(cid):
    import cv2
    cam = find(cid)
    if not cam: return jsonify(error="not found"), 404
    w = workers.get(cid)
    frame = w.raw if (w and w.raw is not None) else camsrc.read_once(cam["source"])
    if frame is None:
        msg = "لم يصل بعد أي صورة من الهاتف، تأكد أن صفحة الكاميرا مفتوحة عليه" if str(cam["source"]).startswith("push:") else "تعذّر قراءة الكاميرا، تحقق من الرابط"
        return jsonify(error=msg), 502
    h, wd = frame.shape[:2]
    if wd > worker.MAX_W: frame = cv2.resize(frame, (worker.MAX_W, int(h * worker.MAX_W / wd)))
    return Response(cv2.imencode(".jpg", frame)[1].tobytes(), mimetype="image/jpeg")


@app.get("/api/cameras/<cid>/stream")
def stream(cid):
    return _mjpeg(cid)


def _mjpeg(cid):
    cam = find(cid)
    src = str(cam["source"]) if cam else ""
    def gen():
        last = None
        token = src[5:] if src.startswith("push:") else None
        while True:
            w = workers.get(cid)
            if w and w.jpg is not None:
                jpg = w.jpg
            elif token:
                item = pushcam.latest_jpg(token)
                jpg = item[0] if item else None
            else:
                return  # كاميرا RTSP بلا بث مباشر إلا بعد الضغط على "تشغيل"
            if jpg is not None and jpg is not last:
                last = jpg
                yield b"--f\r\nContent-Type: image/jpeg\r\n\r\n" + jpg + b"\r\n"
            time.sleep(0.1)
    return Response(gen(), mimetype="multipart/x-mixed-replace; boundary=f")


# ---------- كاميرا الهاتف (بث عبر المتصفح، بلا تطبيق ولا RTSP) ----------
@app.get("/phone")
def phone_page():
    return send_from_directory(app.static_folder, "phone.html")


@app.post("/cam/push/<token>")
def cam_push(token):
    if not re.fullmatch(r"[0-9a-f]{32}", token):
        return jsonify(error="رابط غير صالح"), 400
    data = request.get_data()
    if not data or len(data) < 4 or data[:3] != b"\xff\xd8\xff":
        return jsonify(error="يجب أن تكون صورة JPEG"), 400
    pushcam.push_frame(token, data)
    return jsonify(ok=True)


# ---------- شاشات التلفاز (الفلاش) ----------
def _tv_dev():
    return tv.auth(request.headers.get("X-TV-Token") or request.args.get("tv", ""))


@app.get("/tv")
def tv_page():
    return send_from_directory(app.static_folder, "tv.html")


@app.post("/api/tv/hello")
def tv_hello():
    j = request.get_json(silent=True) or {}
    r = tv.hello(j.get("id"), j.get("name"), request.remote_addr, request.headers.get("X-TV-Token", ""))
    return (jsonify(r), 200) if r else (jsonify(error="bad id"), 400)


@app.get("/api/tv/state")
def tv_state():
    if not _tv_dev(): return jsonify(error="unpaired"), 401
    try: since = int(request.args.get("since", 0))
    except ValueError: since = 0
    ev, seq = tv.since(since)
    cams = [{"id": c["id"], "name": c["name"]} for c in cameras() if c["id"] in workers]
    return jsonify(brand=settings()["brand"], cameras=cams, events=ev, seq=seq)


@app.get("/api/tv/stream/<cid>")
def tv_stream(cid):
    if not _tv_dev(): return jsonify(error="unpaired"), 401
    return _mjpeg(cid)


@app.get("/api/tv/alert/<name>")
def tv_alert_img(name):
    if not _tv_dev(): return jsonify(error="unpaired"), 401
    return alert_img(name)


@app.get("/api/tvdevices")
def tv_devices():
    return jsonify(found=tv.discover(), paired=tv.paired_list())


@app.post("/api/tvdevices/pair")
def tv_pair():
    j = request.get_json(silent=True) or {}
    r = tv.pair(str(j.get("id", "")), str(j.get("code", "")))
    msg = {"ok": "تم الربط ✅", "gone": "الشاشة لم تعد ظاهرة، افتح /tv على التلفاز", "bad": "الرمز غير صحيح",
           "locked": "محاولات كثيرة؛ تغيّر الرمز على الشاشة، أعد المحاولة"}[r]
    return (jsonify(ok=True, message=msg) if r == "ok" else (jsonify(error=msg), 403 if r in ("bad", "locked") else 404))


@app.delete("/api/tvdevices/<did>")
def tv_unpair(did):
    tv.unpair(did); return jsonify(ok=True)


@app.post("/api/tvdevices/test")
def tv_test():
    tv.push_event("اختبار", None, test=True); return jsonify(ok=True)


# ---------- البحث عن الكاميرات ----------
DISC = {"running": False, "found": [], "done": 0, "total": 0, "error": ""}


@app.post("/api/discover")
def discover_start():
    j = request.get_json(silent=True) or {}
    user, pw, ip = str(j.get("user", ""))[:64], str(j.get("pass", ""))[:64], str(j.get("ip", "")).strip()
    hosts = None
    if ip:
        if not discover.is_private(ip): return jsonify(error="عنوان غير مسموح (شبكة محلية فقط)"), 400
        hosts = [ip]
    elif not discover.local_net():
        return jsonify(error="تعذّر تحديد الشبكة المحلية لهذا الجهاز"), 400
    with lock:
        if DISC["running"]: return jsonify(error="البحث جارٍ"), 409
        DISC.update(running=True, found=[], done=0, total=0, error="")

    def prog(found, done, total):
        DISC.update(done=done, total=total)

    def run():
        try:
            DISC["found"] = discover.scan(hosts=hosts, user=user, pw=pw, progress=prog)
        except Exception as e:
            DISC["error"] = "تعذّر البحث"; print("discover:", e)
        finally:
            DISC["running"] = False
    threading.Thread(target=run, daemon=True).start()
    return jsonify(ok=True)


@app.get("/api/discover")
def discover_status():
    return jsonify(DISC)


# ---------- أوامر الموقع السحابي ----------
LAST_SCAN: dict = {}


def cloud_cameras():
    return [{"id": c["id"], "name": c["name"], "enabled": c.get("enabled", False), "zones": bool(c.get("zones")),
             "status": workers[c["id"]].status if c["id"] in workers else "متوقف"} for c in cameras()]


def cloud_scan(p):
    found = discover.scan(user=str(p.get("user", ""))[:64], pw=str(p.get("pass", ""))[:64])
    LAST_SCAN.clear(); LAST_SCAN.update({o["ip"]: o for o in found})
    return {"found": [{k: o.get(k) for k in ("ip", "port", "status", "name", "onvif")} for o in found]}


def cloud_add(p):
    o = LAST_SCAN.get(str(p.get("ip", "")))
    name = str(p.get("name", "")).strip()[:60]
    if not o or not o.get("url"): return {"error": "أعد البحث أولًا"}
    if not name: return {"error": "اكتب اسم الكاميرا"}
    with lock:
        cams = cameras()
        if any(c["source"] == o["url"] for c in cams): return {"error": "الكاميرا مضافة مسبقًا"}
        cams.append({"id": secrets.token_hex(4), "name": name, "source": o["url"], "enabled": False, "zones": None})
        jsave("cameras.json", cams)
    return {"ok": True, "name": name}


cloud.HANDLERS.update(scan=cloud_scan, add_camera=cloud_add)


# ---------- الإعدادات والصفارة ----------
@app.get("/api/settings")
def get_settings():
    s = settings()
    if s["telegram_token"]: s["telegram_token"] = MASK
    if s["cloud_key"]: s["cloud_key"] = MASK
    return jsonify(s)


@app.post("/api/settings")
def set_settings():
    j, s = request.get_json(silent=True) or {}, settings()
    try:
        s["auto_siren"] = bool(j.get("auto_siren", s["auto_siren"]))
        url = str(j.get("siren_url", s["siren_url"])).strip()
        if url and not re.fullmatch(r"https?://\S+", url): raise ValueError("رابط الصفارة غير صحيح")
        s["siren_url"] = url
        s["pick_seconds"] = min(5.0, max(0.2, float(j.get("pick_seconds", s["pick_seconds"]))))
        s["pay_seconds"] = min(30.0, max(0.5, float(j.get("pay_seconds", s["pay_seconds"]))))
        s["min_pickups"] = min(10, max(1, int(j.get("min_pickups", s["min_pickups"]))))
        s["brand"] = str(j.get("brand", s["brand"])).strip()[:40] or DEFAULTS["brand"]
        tok = str(j.get("telegram_token", MASK if s["telegram_token"] else "")).strip()
        if tok != MASK:
            if tok and not re.fullmatch(r"\d{5,}:[\w-]{20,}", tok): raise ValueError("توكن Telegram غير صحيح")
            s["telegram_token"] = tok
        chat = str(j.get("telegram_chat", s["telegram_chat"])).strip()
        if chat and not re.fullmatch(r"-?\d{3,}", chat): raise ValueError("معرّف محادثة Telegram غير صحيح (أرقام فقط)")
        s["telegram_chat"], s["telegram_photo"] = chat, bool(j.get("telegram_photo", s["telegram_photo"]))
        cu = str(j.get("cloud_url", s["cloud_url"])).strip()
        if cu and not re.fullmatch(r"https://\S+", cu): raise ValueError("رابط السحابة يجب أن يبدأ بـ https://")
        s["cloud_url"] = cu
        ck = str(j.get("cloud_key", MASK if s["cloud_key"] else "")).strip()
        if ck != MASK:
            if ck and not re.fullmatch(r"cgk_[\w-]{20,}", ck): raise ValueError("مفتاح السحابة غير صحيح")
            s["cloud_key"] = ck
    except (ValueError, TypeError) as e:
        return jsonify(error=str(e) or "قيم غير صحيحة"), 400
    with lock:
        jsave("settings.json", s)
        for cid, w in list(workers.items()):          # تطبيق القيم الجديدة
            cam = find(cid)
            if cam: start_worker(cam)
    return jsonify(ok=True)


# ---------- إشعارات الهاتف ----------
@app.get("/api/push/key")
def push_key():
    try:
        return jsonify(key=notify.public_key())
    except ImportError:
        return jsonify(error="ثبّت pywebpush (pip install -r requirements.txt)"), 501


@app.post("/api/push/subscribe")
def push_sub():
    return (jsonify(ok=True) if notify.add_sub(request.get_json(silent=True)) else (jsonify(error="اشتراك غير صالح"), 400))


@app.post("/api/push/test")
def push_test():
    s = settings()
    n = notify.send_push({"title": "🔔 " + s["brand"], "body": "اختبار الإشعارات يعمل", "url": "/#alerts", "tag": "test"})
    t = notify.send_telegram(s, "🔔 " + s["brand"] + ": اختبار الإشعارات يعمل")
    return jsonify(devices=n, telegram=t)


@app.get("/manifest.webmanifest")
def manifest():
    b = settings()["brand"]
    icons = [{"src": f"/static/icon-{n}.png", "sizes": f"{n}x{n}", "type": "image/png", "purpose": "any maskable"} for n in (192, 512)]
    return Response(json.dumps({"name": b, "short_name": b[:12], "start_url": "/", "display": "standalone", "dir": "rtl",
                                "lang": "ar", "background_color": "#0b1220", "theme_color": "#050a14", "icons": icons},
                               ensure_ascii=False), mimetype="application/manifest+json")


@app.get("/sw.js")
def sw():
    r = send_from_directory(app.static_folder, "sw.js", mimetype="application/javascript")
    r.headers["Cache-Control"] = "no-cache"
    return r


@app.post("/api/siren/test")
def siren_test():
    return jsonify(played=alarm.play_siren(settings()))


# ---------- الإنذارات ----------
@app.get("/api/alerts")
def alerts():
    items = [json.loads(p.read_text()) for p in sorted(alarm.OUT.glob("*.json"), reverse=True)[:200]]
    st = {"total": len(items), "real": sum(i["label"] == "real" for i in items),
          "false": sum(i["label"] == "false" for i in items)}
    return jsonify(items=items, stats=st)


@app.get("/alerts/<name>")
def alert_img(name):
    if not re.fullmatch(r"[\w-]+\.jpg", name): return "", 404
    return send_from_directory(alarm.OUT, name)


@app.post("/api/alerts/<aid>/label")
def label(aid):
    lab = (request.get_json(silent=True) or {}).get("label")
    if not re.fullmatch(r"[\w-]+", aid) or lab not in ("real", "false"): return jsonify(error="bad"), 400
    p = alarm.OUT / f"{aid}.json"
    if not p.exists(): return jsonify(error="not found"), 404
    j = json.loads(p.read_text()); j["label"] = lab; p.write_text(json.dumps(j, ensure_ascii=False))
    return jsonify(ok=True)


@app.delete("/api/alerts/<aid>")
def del_alert(aid):
    if not re.fullmatch(r"[\w-]+", aid): return jsonify(error="bad"), 400
    for ext in ("json", "jpg"): (alarm.OUT / f"{aid}.{ext}").unlink(missing_ok=True)
    return jsonify(ok=True)


@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


def boot():
    for c in cameras():
        if c.get("enabled") and c.get("zones"): start_worker(c)


def start_https():
    """خادم ثانٍ بشهادة ذاتية التوقيع، لرابط كاميرا الهاتف فقط: المتصفحات (آيفون خصوصًا)
    تمنع الوصول للكاميرا على عنوان شبكة محلية بدون https، فنحتاج https ولو بشهادة غير موثّقة
    (يقبلها المستخدم مرة واحدة من تحذير المتصفح)."""
    try:
        app.run(host="0.0.0.0", port=PORT_HTTPS, threaded=True, ssl_context="adhoc")
    except Exception as e:
        print(f"\n⚠️ تعذّر تشغيل رابط https لكاميرا الهاتف ({e}). ثبّت الحزمة: pip install pyopenssl\n")


cloud.start_agent(settings, cloud_cameras)
boot()

if __name__ == "__main__":
    threading.Thread(target=start_https, daemon=True).start()
    app.run(host=os.environ.get("HOST", "0.0.0.0"), port=PORT, threaded=True)
