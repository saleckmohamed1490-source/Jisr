"""إشعارات الهاتف: Web Push (للتطبيق المثبَّت) + Telegram (يعمل بدون HTTPS)."""
import base64, json, threading, urllib.request, uuid
from pathlib import Path

DATA = Path(".")
_lock = threading.Lock()


def init(data_dir):
    global DATA
    DATA = Path(data_dir)


# ---------- Web Push ----------
def _vapid():
    from py_vapid import Vapid
    p = DATA / "vapid_private.pem"
    if p.exists():
        return Vapid.from_file(str(p)), p
    v = Vapid(); v.generate_keys(); v.save_key(str(p))
    p.chmod(0o600)
    return v, p


def public_key():
    from cryptography.hazmat.primitives import serialization
    v, _ = _vapid()
    raw = v.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def subs():
    p = DATA / "push.json"
    return json.loads(p.read_text()) if p.exists() else []


def _save(s):
    (DATA / "push.json").write_text(json.dumps(s))


def add_sub(sub):
    ok = (isinstance(sub, dict) and str(sub.get("endpoint", "")).startswith("https://")
          and isinstance(sub.get("keys"), dict) and sub["keys"].get("p256dh") and sub["keys"].get("auth"))
    if not ok:
        return False
    sub = {"endpoint": sub["endpoint"], "keys": {"p256dh": sub["keys"]["p256dh"], "auth": sub["keys"]["auth"]}}
    with _lock:
        s = [x for x in subs() if x["endpoint"] != sub["endpoint"]] + [sub]
        _save(s[-20:])
    return True


def send_push(payload):
    """يرسل لكل الأجهزة المشتركة ويحذف المنتهية. يرجع عدد الأجهزة الناجحة/المتبقية."""
    try:
        from pywebpush import webpush, WebPushException
    except ImportError:
        return 0
    cur, keep, _p = subs(), [], _vapid()[1]
    for s in cur:
        try:
            webpush(s, json.dumps(payload), vapid_private_key=str(_p),
                    vapid_claims={"sub": "mailto:alerts@example.com"}, ttl=3600)
            keep.append(s)
        except WebPushException as e:
            if getattr(e.response, "status_code", None) not in (404, 410):
                keep.append(s)
        except Exception as e:
            print("push error:", repr(e)); keep.append(s)
    with _lock:
        if len(keep) != len(cur): _save(keep)
    return len(keep)


# ---------- Telegram ----------
def send_telegram(settings, text, jpg_path=None):
    tok, chat = settings.get("telegram_token"), settings.get("telegram_chat")
    if not tok or not chat:
        return False
    base = f"https://api.telegram.org/bot{tok}/"
    try:
        if jpg_path and settings.get("telegram_photo", True) and Path(jpg_path).exists():
            b = uuid.uuid4().hex
            parts = b"".join(
                f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
                for k, v in (("chat_id", chat), ("caption", text)))
            parts += (f'--{b}\r\nContent-Disposition: form-data; name="photo"; filename="a.jpg"\r\n'
                      f"Content-Type: image/jpeg\r\n\r\n").encode() + Path(jpg_path).read_bytes() + f"\r\n--{b}--\r\n".encode()
            req = urllib.request.Request(base + "sendPhoto", parts, {"Content-Type": f"multipart/form-data; boundary={b}"})
        else:
            req = urllib.request.Request(base + "sendMessage", json.dumps({"chat_id": chat, "text": text}).encode(),
                                         {"Content-Type": "application/json"})
        urllib.request.urlopen(req, timeout=10).read()
        return True
    except Exception as e:
        print("telegram error:", type(e).__name__)      # لا نطبع الرابط لأنه يحوي التوكن
        return False


# ---------- نقطة الدخول عند الإنذار ----------
def on_alert(aid, cam_name, jpg_path, settings):
    brand = settings.get("brand") or "حارس الكاميرا"
    body = f"{cam_name}: شخص عبر الباب بمشتريات غير مدفوعة"
    send_push({"title": f"🚨 {brand}", "body": body, "url": "/#alerts", "tag": aid})
    send_telegram(settings, f"🚨 {brand}\n{body}", jpg_path)
