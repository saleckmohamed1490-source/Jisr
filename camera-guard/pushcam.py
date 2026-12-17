"""تخزين آخر إطار تُرسله كاميرا هاتف عبر المتصفح (بدل الاتصال المباشر بالكاميرا عبر RTSP).
كل كاميرا هاتف لها رمز عشوائي خاص بها (token) يُستعمل في رابط صفحة الهاتف وفي عنوان الإرسال،
حتى لا يحتاج الهاتف لتسجيل دخول إلى التطبيق."""
import secrets
import threading
import time

_lock = threading.Lock()
_store: dict = {}  # token -> (jpg_bytes, timestamp)


def new_token():
    return secrets.token_hex(16)


def push_frame(token, jpg_bytes):
    with _lock:
        _store[token] = (jpg_bytes, time.time())


def latest_jpg(token):
    with _lock:
        return _store.get(token)
