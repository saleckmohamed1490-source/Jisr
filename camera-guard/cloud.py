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


def start_heartbeat(get_settings):
    def loop():
        while True:
            s = get_settings()
            if enabled(s):
                try: heartbeat(s)
                except Exception as e: print("cloud heartbeat failed:", e)
            time.sleep(HEARTBEAT)
    threading.Thread(target=loop, daemon=True).start()
