"""رفع الإنذارات إلى موقع الويب السحابي (Supabase Edge Function) + نبضة اتصال."""
import json, threading, time, urllib.request, uuid
from pathlib import Path

HEARTBEAT = 60


def _post(url, key, data, ctype, timeout=15):
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"x-site-key": key, "Content-Type": ctype})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status


def enabled(s):
    return bool(s.get("cloud_url") and s.get("cloud_key"))


def upload(cam_name, jpg_path, s):
    b = uuid.uuid4().hex
    img = Path(jpg_path).read_bytes()
    body = (f'--{b}\r\nContent-Disposition: form-data; name="camera"\r\n\r\n{cam_name}\r\n'
            f'--{b}\r\nContent-Disposition: form-data; name="image"; filename="a.jpg"\r\n'
            f'Content-Type: image/jpeg\r\n\r\n').encode() + img + f'\r\n--{b}--\r\n'.encode()
    return _post(s["cloud_url"], s["cloud_key"], body, f"multipart/form-data; boundary={b}")


def heartbeat(s):
    return _post(s["cloud_url"], s["cloud_key"], json.dumps({"action": "heartbeat"}).encode(), "application/json")


def on_alert(aid, cam_name, jpg_path, s):
    if not enabled(s): return
    for i in range(3):
        try:
            upload(cam_name, jpg_path, s); return
        except Exception as e:
            print("cloud upload failed:", e)
            time.sleep(2 * (i + 1))


HANDLERS = {}        # kind -> fn(payload) -> dict  (يسجّلها app.py)


def post_json(s, body, timeout=15):
    req = urllib.request.Request(s["cloud_url"], data=json.dumps(body).encode(), method="POST",
                                 headers={"x-site-key": s["cloud_key"], "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode() or "{}")


def run_cmd(s, cmd):
    fn = HANDLERS.get(cmd.get("kind"))
    try:
        res, status = (fn(cmd.get("payload") or {}), "done") if fn else ({"error": "أمر غير مدعوم"}, "error")
    except Exception as e:
        print("cloud command failed:", e); res, status = {"error": "فشل التنفيذ"}, "error"
    for i in range(3):
        try:
            post_json(s, {"action": "report", "id": cmd["id"], "status": status, "result": res}); return
        except Exception as e:
            print("cloud report failed:", e); time.sleep(2)


def poll_once(s, get_cameras):
    """يرجع الفاصل المقترح قبل الاستعلام التالي"""
    r = post_json(s, {"action": "poll", "cameras": get_cameras()})
    for cmd in r.get("commands", []):
        threading.Thread(target=run_cmd, args=(s, cmd), daemon=True).start()
    return max(1, min(60, int(r.get("interval", 15))))


def start_agent(get_settings, get_cameras):
    """استعلام دوري: يعمل كنبضة اتصال ويستقبل أوامر الموقع (بحث/إضافة كاميرا)."""
    def loop():
        wait = 15
        while True:
            s = get_settings()
            if enabled(s):
                try: wait = poll_once(s, get_cameras)
                except Exception as e: print("cloud poll failed:", e); wait = 15
            time.sleep(wait)
    threading.Thread(target=loop, daemon=True).start()


def start_heartbeat(get_settings):
    def loop():
        while True:
            s = get_settings()
            if enabled(s):
                try: heartbeat(s)
                except Exception as e: print("cloud heartbeat failed:", e)
            time.sleep(HEARTBEAT)
    threading.Thread(target=loop, daemon=True).start()
