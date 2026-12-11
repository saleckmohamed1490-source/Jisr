#!/usr/bin/env python3
"""متجر بطاقات هدايا: الزبون يطلب → المسؤول يوافق → الخادم يشتري البطاقة من Bitrefill (من رصيد USDT) ويسلّمها في التطبيق."""
import io
import os
import re
import secrets
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path

import bcrypt
from concurrent.futures import ThreadPoolExecutor
from itsdangerous import BadSignature, URLSafeTimedSerializer
from flask import Flask, Response, abort, g, jsonify, request, send_file, send_from_directory, session
from PIL import Image

import bitrefill_client as bf

BASE = Path(__file__).resolve().parent
DATA = Path(os.environ.get("GC_DATA_DIR", BASE / "data"))
UPLOADS = DATA / "receipts"
DB_PATH = DATA / "giftcards.db"
UPLOADS.mkdir(parents=True, exist_ok=True)

MAX_ORDER_USD = float(os.environ.get("GC_MAX_ORDER_USD", "100"))   # سقف الطلب الواحد
DAILY_CAP_USD = float(os.environ.get("GC_DAILY_CAP_USD", "500"))   # سقف الصرف خلال 24 ساعة
MIN_ORDER_USD = 1.0
ADMIN_USER = os.environ.get("GC_ADMIN_USER", "admin")
ADMIN_PASSWORD = os.environ.get("GC_ADMIN_PASSWORD") or secrets.token_urlsafe(12)
if not os.environ.get("GC_ADMIN_PASSWORD"):
    print(f"[!] GC_ADMIN_PASSWORD غير مضبوط. كلمة مرور مؤقتة للمسؤول ({ADMIN_USER}): {ADMIN_PASSWORD}")
ADMIN_HASH = bcrypt.hashpw(ADMIN_PASSWORD.encode(), bcrypt.gensalt())

app = Flask(__name__, static_folder=str(BASE / "static"), static_url_path="/static")
app.secret_key = os.environ.get("GC_SECRET") or secrets.token_hex(32)
app.config.update(
    MAX_CONTENT_LENGTH=5 * 1024 * 1024,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("GC_HTTPS", "") == "1",
)

# ---------------------------------------------------------------- DB
def now():
    return datetime.now(timezone.utc).isoformat()


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH, timeout=15, isolation_level=None)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def _close(_):
    d = g.pop("db", None)
    if d:
        d.close()


def init_db():
    c = sqlite3.connect(DB_PATH)
    c.executescript("""
    CREATE TABLE IF NOT EXISTS users(
      id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      password_hash BLOB NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS requests(
      id INTEGER PRIMARY KEY AUTOINCREMENT, public_id TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id),
      amount_usd REAL NOT NULL, price_mru REAL NOT NULL, rate_used REAL NOT NULL,
      receipt_path TEXT,
      status TEXT NOT NULL DEFAULT 'pending',  -- pending|processing|delivered|rejected|failed|review
      product_id TEXT NOT NULL DEFAULT '', product_name TEXT, package_id TEXT, face_value REAL,
      gift_code TEXT, pin TEXT, link TEXT, instructions TEXT, reference_no TEXT, expires_at TEXT, is_mock INTEGER DEFAULT 0,
      note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS ix_req_user ON requests(user_id, id DESC);
    CREATE INDEX IF NOT EXISTS ix_req_status ON requests(status);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT OR IGNORE INTO settings VALUES('mru_per_usd','42');
    """)
    c.commit()
    c.close()


init_db()


def setting(key):
    return db().execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()["value"]


# ---------------------------------------------------------------- helpers
_ser = URLSafeTimedSerializer(app.secret_key, salt="gifto-token")
TOKEN_AGE = 30 * 86400
CORS_ORIGINS = {"capacitor://localhost", "https://localhost", "http://localhost", "ionic://localhost"} | \
    set(filter(None, os.environ.get("GC_CORS_ORIGINS", "").split(",")))


@app.after_request
def _cors(resp):
    o = request.headers.get("Origin")
    if o in CORS_ORIGINS:   # تطبيق الجوال (توكن في ترويسة، بلا كوكيز)
        resp.headers["Access-Control-Allow-Origin"] = o
        resp.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        resp.headers["Vary"] = "Origin"
    return resp


def cur_uid():
    a = request.headers.get("Authorization", "")
    if a.startswith("Bearer "):
        try:
            return _ser.loads(a[7:], max_age=TOKEN_AGE)
        except BadSignature:
            return None
    return session.get("uid")


def login_user(uid):
    session.clear(); session["uid"] = uid
    return jsonify(ok=True, token=_ser.dumps(uid))

_hits = {}


def rate_limit(bucket, limit=8, window=60):
    k = (bucket, request.remote_addr)
    ts = [t for t in _hits.get(k, []) if time.time() - t < window]
    if len(ts) >= limit:
        abort(429)
    ts.append(time.time())
    _hits[k] = ts


def user_required(f):
    @wraps(f)
    def w(*a, **k):
        if not cur_uid():
            return jsonify(error="سجّل الدخول أولاً"), 401
        return f(*a, **k)
    return w


def admin_required(f):
    @wraps(f)
    def w(*a, **k):
        if not session.get("admin"):
            return jsonify(error="غير مصرّح"), 401
        return f(*a, **k)
    return w


def card_view(r, reveal=True):
    d = {k: r[k] for k in ("public_id", "product_name", "amount_usd", "price_mru", "status", "created_at", "expires_at", "is_mock", "note")}
    if reveal and r["status"] == "delivered":
        d.update({k: r[k] for k in ("gift_code", "pin", "link", "instructions")})
    return d


# ---------------------------------------------------------------- customer API
@app.get("/")
def landing():
    return send_from_directory(app.static_folder, "landing.html")


@app.get("/app")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/admin")
def admin_page():
    return send_from_directory(app.static_folder, "admin.html")


@app.get("/api/config")
def config():
    return jsonify(mru_per_usd=float(setting("mru_per_usd")), min=MIN_ORDER_USD, max=MAX_ORDER_USD,
                   mock=bf.MOCK, test=bf.TEST,
                   payment=os.environ.get("GC_PAYMENT_INFO", "").replace("\\n", "\n"))


_pcache = {}


@app.get("/api/products")
@user_required
def products():
    rate_limit("search", 20, 60)
    q = (request.args.get("q") or "").strip()[:100]
    if not q:
        return jsonify(products=[])
    hit = _pcache.get(q.lower())
    if not hit or time.time() - hit[0] > 300:
        try:
            res = [p for p in bf.search_products(q) if p["in_stock"] and p["currency"] == "USD"]
        except (bf.BitrefillError, bf.BitrefillUnknown):
            return jsonify(error="تعذّر جلب المنتجات الآن"), 502
        hit = _pcache[q.lower()] = (time.time(), res)
    return jsonify(products=hit[1])


_cat = {"t": 0, "items": [], "loading": False, "err": ""}
_cat_lock = threading.Lock()


def _load_catalog():
    try:
        res = bf.list_all()
        items = [p for p in res if p["in_stock"] and p["currency"] == "USD" and p.get("name") and (p["packages"] or p["range"])
                 and (bf.MOCK or bf.TEST or not p["id"].startswith("test-"))]
        items.sort(key=lambda p: (p["name"] or "").lower())
        if items:
            _cat.update(t=time.time(), items=items, err="")
        else:
            _cat["err"] = "empty"
    except Exception as e:
        _cat["err"] = str(e)[:160]
        app.logger.error("catalog load failed: %s", e)
    finally:
        _cat["loading"] = False


@app.get("/api/catalog")
@user_required
def catalog():
    """كل منتجات Bitrefill (تُحمَّل في الخلفية وتُخزَّن ساعة)."""
    rate_limit("catalog", 30, 60)
    stale = time.time() - _cat["t"] > 3600
    if stale:
        with _cat_lock:
            if not _cat["loading"]:
                _cat["loading"] = True
                threading.Thread(target=_load_catalog, daemon=True).start()
    return jsonify(products=_cat["items"], loading=_cat["loading"] and not _cat["items"], error=_cat["err"] if not _cat["items"] else "")


@app.post("/api/register")
def register():
    rate_limit("reg")
    j = request.get_json(silent=True) or {}
    name, phone, pw = (j.get("name") or "").strip(), re.sub(r"\D", "", j.get("phone") or ""), j.get("password") or ""
    if not name or not re.fullmatch(r"222[2347]\d{7}", phone) or len(pw) < 6:
        return jsonify(error="تحقق من الاسم، والهاتف (8 أرقام تبدأ بـ 2 أو 3 أو 4 أو 7)، وكلمة المرور (6 أحرف على الأقل)"), 400
    try:
        cur = db().execute("INSERT INTO users(phone,name,password_hash,created_at) VALUES(?,?,?,?)",
                           (phone, name[:60], bcrypt.hashpw(pw.encode(), bcrypt.gensalt()), now()))
    except sqlite3.IntegrityError:
        return jsonify(error="هذا الرقم مسجّل مسبقاً"), 409
    return login_user(cur.lastrowid)


@app.post("/api/login")
def login():
    rate_limit("login")
    j = request.get_json(silent=True) or {}
    phone = re.sub(r"\D", "", j.get("phone") or "")
    u = db().execute("SELECT * FROM users WHERE phone=?", (phone,)).fetchone()
    if not u or not bcrypt.checkpw((j.get("password") or "").encode(), u["password_hash"]):
        return jsonify(error="بيانات الدخول غير صحيحة"), 401
    return login_user(u["id"])


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/me")
def me():
    uid = cur_uid()
    if not uid:
        return jsonify(user=None)
    u = db().execute("SELECT name,phone FROM users WHERE id=?", (uid,)).fetchone()
    return jsonify(user=dict(u) if u else None)


FEATURED = {
    "popular": ["steam", "amazon", "netflix", "playstation", "spotify", "google play", "apple", "xbox", "roblox", "disney", "uber eats", "starbucks"],
    "games": ["steam", "playstation", "xbox", "nintendo", "roblox", "fortnite", "razer", "league of legends"],
    "shopping": ["amazon", "ebay", "walmart", "apple", "google play", "target", "best buy", "ikea"],
    "entertainment": ["netflix", "spotify", "disney", "youtube", "twitch", "hulu", "audible"],
    "food": ["uber eats", "starbucks", "doordash", "domino", "kfc", "mcdonald"],
}
_fcache = {}


@app.get("/api/featured")
@user_required
def featured():
    """كتالوج الواجهة: أول منتج متاح بالدولار لكل علامة، يُخزَّن ساعة لتخفيف الطلبات على Bitrefill."""
    rate_limit("feat", 30, 60)
    cat = request.args.get("cat", "popular")
    if cat not in FEATURED:
        return jsonify(error="قسم غير معروف"), 400
    hit = _fcache.get(cat)
    if not hit or time.time() - hit[0] > 3600:
        qs = (["test"] if bf.TEST and not bf.MOCK and cat == "popular" else []) + FEATURED[cat]

        def one(q):
            try:
                res = bf.search_products(q)
            except (bf.BitrefillError, bf.BitrefillUnknown):
                return []
            ok = [p for p in res if p["in_stock"] and p["currency"] == "USD" and (q == "test" or bf.MOCK or not p["id"].startswith("test-"))]
            return ok[:1]
        with ThreadPoolExecutor(4) as ex:
            lists = list(ex.map(one, qs))
        seen, items = set(), []
        for l in lists:
            for p in l:
                if p["id"] not in seen:
                    seen.add(p["id"]); items.append(p)
        if not items:   # لا نخزّن الفشل
            return jsonify(products=[])
        hit = _fcache[cat] = (time.time(), items)
    return jsonify(products=hit[1])


@app.post("/api/requests")
@user_required
def create_request():
    rate_limit("order", 5, 60)
    pid_, pkg = request.form.get("product_id", ""), request.form.get("package_id") or None
    prod = bf.get_product(pid_) if pid_ else None
    if not prod or not prod["in_stock"] or prod["currency"] != "USD":
        return jsonify(error="المنتج غير متاح"), 400
    if pkg:  # القيمة تُؤخذ من Bitrefill وليس من العميل
        match = next((x for x in prod["packages"] if x["id"] == pkg), None)
        if not match:
            return jsonify(error="الفئة غير متاحة"), 400
        amount = match["value"]
    else:
        try:
            amount = round(float(request.form.get("amount", "")), 2)
        except ValueError:
            return jsonify(error="مبلغ غير صالح"), 400
        rg = prod["range"]
        if not rg or not (float(rg["min"]) <= amount <= float(rg["max"])):
            return jsonify(error="المبلغ خارج النطاق المتاح لهذا المنتج"), 400
    if not (MIN_ORDER_USD <= amount <= MAX_ORDER_USD):
        return jsonify(error=f"المبلغ بين {MIN_ORDER_USD:g} و {MAX_ORDER_USD:g} دولار"), 400
    f = request.files.get("receipt")
    if not f:
        return jsonify(error="ارفع صورة إيصال الدفع"), 400
    try:
        im = Image.open(f.stream); fmt = im.format; im.verify()
    except Exception:
        return jsonify(error="ملف الإيصال ليس صورة صالحة"), 400
    ext = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}.get(fmt)
    if not ext:
        return jsonify(error="الصيغ المسموحة: JPG / PNG / WEBP"), 400
    f.stream.seek(0)
    fname = f"{uuid.uuid4().hex}.{ext}"
    f.save(UPLOADS / fname)
    rate = float(setting("mru_per_usd"))
    pid = uuid.uuid4().hex[:10].upper()
    db().execute("""INSERT INTO requests(public_id,user_id,product_id,product_name,package_id,amount_usd,price_mru,rate_used,receipt_path,created_at,updated_at)
                    VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                 (pid, cur_uid(), prod["id"], (prod["name"] or "")[:80], pkg, amount, round(amount * rate, 2), rate, fname, now(), now()))
    return jsonify(ok=True, id=pid)


@app.get("/api/requests")
@user_required
def my_requests():
    rows = db().execute("SELECT * FROM requests WHERE user_id=? ORDER BY id DESC LIMIT 100", (cur_uid(),)).fetchall()
    return jsonify(requests=[card_view(r) for r in rows])


# ---------------------------------------------------------------- admin API
@app.post("/api/admin/login")
def admin_login():
    rate_limit("alogin", 5, 60)
    j = request.get_json(silent=True) or {}
    ok = (j.get("username") == ADMIN_USER) & bcrypt.checkpw((j.get("password") or "").encode(), ADMIN_HASH)
    if not ok:
        return jsonify(error="بيانات غير صحيحة"), 401
    session.clear(); session["admin"] = True
    return jsonify(ok=True)


@app.get("/api/admin/state")
def admin_state():
    return jsonify(admin=bool(session.get("admin")), ready=bf.configured(), mock=bf.MOCK, test=bf.TEST)


@app.get("/api/admin/requests")
@admin_required
def admin_list():
    status = request.args.get("status")
    q = """SELECT r.*, u.name, u.phone FROM requests r JOIN users u ON u.id=r.user_id"""
    rows = db().execute(q + (" WHERE r.status=?" if status else "") + " ORDER BY r.id DESC LIMIT 200",
                        (status,) if status else ()).fetchall()
    out = []
    for r in rows:
        d = card_view(r, reveal=False); d.update(id=r["id"], name=r["name"], phone=r["phone"], reference_no=r["reference_no"], product_id=r["product_id"])
        out.append(d)
    return jsonify(requests=out)


@app.get("/api/admin/receipt/<int:rid>")
@admin_required
def admin_receipt(rid):
    r = db().execute("SELECT receipt_path FROM requests WHERE id=?", (rid,)).fetchone()
    if not r:
        abort(404)
    return send_file(UPLOADS / Path(r["receipt_path"]).name)


@app.route("/api/admin/settings", methods=["GET", "PUT"])
@admin_required
def admin_settings():
    if request.method == "PUT":
        try:
            v = float((request.get_json(silent=True) or {}).get("mru_per_usd"))
            assert 1 <= v <= 10000
        except Exception:
            return jsonify(error="سعر غير صالح"), 400
        db().execute("UPDATE settings SET value=? WHERE key='mru_per_usd'", (str(v),))
    return jsonify(mru_per_usd=float(setting("mru_per_usd")), max_order=MAX_ORDER_USD, daily_cap=DAILY_CAP_USD)


@app.post("/api/admin/requests/<int:rid>/reject")
@admin_required
def admin_reject(rid):
    note = ((request.get_json(silent=True) or {}).get("note") or "")[:200]
    cur = db().execute("UPDATE requests SET status='rejected',note=?,updated_at=? WHERE id=? AND status IN('pending','failed')",
                       (note, now(), rid))
    return (jsonify(ok=True), 200) if cur.rowcount else (jsonify(error="الحالة لا تسمح بالرفض"), 409)


def _finish(rid, invoice_id):
    """يستعلم عن الفاتورة ويحدّث الطلب. لا ينشئ فاتورة جديدة أبداً."""
    try:
        state, data = bf.wait_result(invoice_id)
    except (bf.BitrefillError, bf.BitrefillUnknown) as e:
        state, data = "pending", {"error": str(e)[:100]}
    d = db()
    if state == "delivered":
        d.execute("""UPDATE requests SET status='delivered',gift_code=?,pin=?,link=?,instructions=?,expires_at=?,is_mock=?,note=NULL,updated_at=? WHERE id=?""",
                  (data.get("code"), data.get("pin"), data.get("link"), data.get("instructions"), data.get("expiration_date"),
                   int(bf.MOCK), now(), rid))
    elif state == "failed":
        d.execute("UPDATE requests SET status='failed',reference_no=NULL,note=?,updated_at=? WHERE id=?",
                  (f"{data.get('error')} (فاتورة {invoice_id})"[:200], now(), rid))
    else:
        d.execute("UPDATE requests SET status='review',note=?,updated_at=? WHERE id=?",
                  ("الفاتورة لم تكتمل بعد — اضغط «تحديث الحالة»", now(), rid))
    return state


@app.post("/api/admin/requests/<int:rid>/approve")
@admin_required
def admin_approve(rid):
    """الموافقة = إنشاء فاتورة Bitrefill تُدفع من الرصيد. الانتقال إلى processing ذرّي لمنع الشراء المزدوج."""
    if not bf.configured():
        return jsonify(error="مفتاح Bitrefill غير مضبوط على الخادم"), 503
    d = db()
    r = d.execute("SELECT * FROM requests WHERE id=?", (rid,)).fetchone()
    if not r:
        abort(404)
    if r["status"] == "review" and r["reference_no"]:
        return jsonify(error="توجد فاتورة قائمة لهذا الطلب: استخدم «تحديث الحالة» بدل الشراء من جديد"), 409
    since = datetime.fromtimestamp(time.time() - 86400, timezone.utc).isoformat()
    spent = d.execute("""SELECT COALESCE(SUM(amount_usd),0) s FROM requests
        WHERE status IN('processing','delivered','review') AND is_mock=0 AND updated_at > ?""", (since,)).fetchone()["s"]
    if spent + r["amount_usd"] > DAILY_CAP_USD and not bf.MOCK:
        return jsonify(error=f"تجاوز السقف اليومي ({DAILY_CAP_USD:g} دولار)"), 429
    allowed = ["pending", "failed"] + (["review"] if (request.get_json(silent=True) or {}).get("confirm_not_created") else [])
    cur = d.execute(f"UPDATE requests SET status='processing',updated_at=? WHERE id=? AND status IN({','.join('?'*len(allowed))})",
                    (now(), rid, *allowed))
    if cur.rowcount != 1:
        return jsonify(error="الطلب ليس في حالة تسمح بالموافقة (ربما عولج مسبقاً)"), 409
    try:
        inv = bf.create_invoice(r["product_id"], r["package_id"], None if r["package_id"] else r["amount_usd"])
    except bf.BitrefillError as e:
        d.execute("UPDATE requests SET status='failed',note=?,updated_at=? WHERE id=?", (str(e)[:200], now(), rid))
        return jsonify(error=str(e)), 502
    except bf.BitrefillUnknown as e:
        d.execute("UPDATE requests SET status='review',note=?,updated_at=? WHERE id=?",
                  ("حالة غير مؤكدة: راجع سجل الفواتير في Bitrefill قبل أي إعادة. " + str(e)[:80], now(), rid))
        return jsonify(error="انقطع الاتصال بـ Bitrefill وقد تكون الفاتورة أُنشئت. راجع حسابك قبل أي إعادة."), 504
    d.execute("UPDATE requests SET reference_no=? WHERE id=?", (inv, rid))   # نحفظ الفاتورة فوراً قبل أي انتظار
    state = _finish(rid, inv)
    return jsonify(ok=state == "delivered", state=state, mock=bf.MOCK)


@app.post("/api/admin/requests/<int:rid>/refresh")
@admin_required
def admin_refresh(rid):
    """للطلبات العالقة: يستعلم عن الفاتورة الموجودة فقط (لا شراء جديد)."""
    r = db().execute("SELECT status,reference_no FROM requests WHERE id=?", (rid,)).fetchone()
    if not r or r["status"] != "review" or not r["reference_no"]:
        return jsonify(error="لا توجد فاتورة لتحديثها"), 409
    return jsonify(state=_finish(rid, r["reference_no"]))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
