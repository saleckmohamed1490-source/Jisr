"""شاشات التلفاز (الفلاش): اكتشاف، ربط برمز، وبثّ أحداث الإنذار لها."""
import hashlib, hmac, json, re, secrets, threading, time
from collections import deque
from pathlib import Path

DATA = Path(".")
lock = threading.RLock()
unpaired: dict = {}    # id -> {name, ip, code, tries, last}   (في الذاكرة فقط)
pending: dict = {}     # id -> (token, ts)  يُسلَّم للشاشة مرة واحدة بعد الربط
seen: dict = {}        # id -> آخر ظهور لشاشة مرتبطة
events: deque = deque(maxlen=50)
_seq = 0
ID_RE = re.compile(r"[0-9a-f]{16}")
ONLINE_SECS = 12


def init(data_dir):
    global DATA
    DATA = Path(data_dir)


def paired():
    p = DATA / "tv_devices.json"
    return json.loads(p.read_text()) if p.exists() else []


def _save(lst):
    (DATA / "tv_devices.json").write_text(json.dumps(lst, ensure_ascii=False, indent=1))


def _h(tok):
    return hashlib.sha256(tok.encode()).hexdigest()


def _gc(now):
    for k in [k for k, u in unpaired.items() if now - u["last"] > 60]: del unpaired[k]
    for k in [k for k, (_, ts) in pending.items() if now - ts > 120]: del pending[k]


def hello(did, name, ip, token=""):
    """الشاشة تعلن عن نفسها كل بضع ثوانٍ. يرجع dict أو None إن كان المعرّف غير صالح."""
    if not isinstance(did, str) or not ID_RE.fullmatch(did):
        return None
    name = (str(name or "").strip()[:30]) or "شاشة"
    now = time.time()
    with lock:
        _gc(now)
        dev = next((p for p in paired() if p["id"] == did), None)
        if dev and token and hmac.compare_digest(_h(token), dev["token_hash"]):
            seen[did] = now
            return {"paired": True, "name": dev["name"]}
        if did in pending:                                   # تسليم الرمز السري مرة واحدة
            tok, _ = pending.pop(did); seen[did] = now
            return {"paired": True, "token": tok}
        u = unpaired.get(did)
        if not u:
            if len(unpaired) >= 20:
                return {"paired": False, "busy": True}
            u = unpaired[did] = {"code": f"{secrets.randbelow(10**6):06d}", "tries": 0}
        u.update(name=name, ip=ip, last=now)
        return {"paired": False, "code": u["code"]}


def auth(token):
    """يرجع الشاشة المرتبطة المطابقة للرمز السري أو None."""
    if not token:
        return None
    h = _h(token)
    with lock:
        for p in paired():
            if hmac.compare_digest(h, p["token_hash"]):
                seen[p["id"]] = time.time()
                return p
    return None


def discover():
    now = time.time()
    with lock:
        _gc(now)
        return [{"id": k, "name": u["name"], "ip": u["ip"]} for k, u in unpaired.items() if now - u["last"] < 20]


def paired_list():
    now = time.time()
    with lock:
        return [{"id": p["id"], "name": p["name"], "ip": p.get("ip", ""), "paired_at": p["paired_at"],
                 "online": now - seen.get(p["id"], 0) < ONLINE_SECS} for p in paired()]


def pair(did, code):
    """يرجع: ok | gone | bad | locked"""
    with lock:
        u = unpaired.get(did)
        if not u:
            return "gone"
        if u["tries"] >= 5:
            u["code"], u["tries"] = f"{secrets.randbelow(10**6):06d}", 0     # رمز جديد على الشاشة
            return "locked"
        if not hmac.compare_digest(u["code"], str(code).strip()):
            u["tries"] += 1
            return "bad"
        tok = secrets.token_urlsafe(24)
        lst = [p for p in paired() if p["id"] != did] + [{
            "id": did, "name": u["name"], "ip": u["ip"], "token_hash": _h(tok),
            "paired_at": time.strftime("%Y-%m-%d %H:%M")}]
        _save(lst)
        pending[did] = (tok, time.time()); del unpaired[did]
        return "ok"


def unpair(did):
    with lock:
        _save([p for p in paired() if p["id"] != did]); seen.pop(did, None)


def push_event(camera, aid=None, test=False):
    global _seq
    with lock:
        _seq += 1
        events.append({"seq": _seq, "camera": camera, "aid": aid, "test": test, "ts": time.strftime("%H:%M:%S")})


def since(n):
    with lock:
        return [e for e in events if e["seq"] > n], _seq
