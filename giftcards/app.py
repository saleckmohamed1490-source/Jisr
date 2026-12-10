#!/usr/bin/env python3
"""متجر بطاقات هدايا Binance: الزبون يطلب → المسؤول يوافق → الخادم يشتري البطاقة من Binance ويسلّمها في التطبيق."""
import io
import os
import re
import secrets
import sqlite3
import time
import uuid
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path

import bcrypt
from flask import Flask, Response, abort, g, jsonify, request, send_file, send_from_directory, session
from PIL import Image

import binance_client as bn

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
      gift_code TEXT, reference_no TEXT, expires_at INTEGER, is_mock INTEGER DEFAULT 0,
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
        if not session.get("uid"):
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
    d = {k: r[k] for k in ("public_id", "amount_usd", "price_mru", "status", "created_at", "expires_at", "is_mock", "note")}
    if reveal and r["status"] == "delivered":
        d["gift_code"] = r["gift_code"]
    return d


# ---------------------------------------------------------------- customer API
@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.get("/admin")
def admin_page():
    return send_from_directory(app.static_folder, "admin.html")


@app.get("/api/config")
def config():
    return jsonify(mru_per_usd=float(setting("mru_per_usd")), min=MIN_ORDER_USD, max=MAX_ORDER_USD,
                   amounts=[a for a in (5, 10, 25, 50, 100) if a <= MAX_ORDER_USD], mock=bn.MOCK)


@app.post("/api/register")
def register():
    rate_limit("reg")
    j = request.get_json(silent=True) or {}
    name, phone, pw = (j.get("name") or "").strip(), re.sub(r"\D", "", j.get("phone") or ""), j.get("password") or ""
    if not name or not (7 <= len(phone) <= 15) or len(pw) < 6:
        return jsonify(error="تحقق من الاسم والهاتف (7–15 رقم) وكلمة المرور (6 أحرف على الأقل)"), 400
    try:
        cur = db().execute("INSERT INTO users(phone,name,password_hash,created_at) VALUES(?,?,?,?)",
                           (phone, name[:60], bcrypt.hashpw(pw.encode(), bcrypt.gensalt()), now()))
    except sqlite3.IntegrityError:
        return jsonify(error="هذا الرقم مسجّل مسبقاً"), 409
    session.clear(); session["uid"] = cur.lastrowid
    return jsonify(ok=True)


@app.post("/api/login")
def login():
    rate_limit("login")
    j = request.get_json(silent=True) or {}
    phone = re.sub(r"\D", "", j.get("phone") or "")
    u = db().execute("SELECT * FROM users WHERE phone=?", (phone,)).fetchone()
    if not u or not bcrypt.checkpw((j.get("password") or "").encode(), u["password_hash"]):
        return jsonify(error="بيانات الدخول غير صحيحة"), 401
    session.clear(); session["uid"] = u["id"]
    return jsonify(ok=True)


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/me")
def me():
    if not session.get("uid"):
        return jsonify(user=None)
    u = db().execute("SELECT name,phone FROM users WHERE id=?", (session["uid"],)).fetchone()
    return jsonify(user=dict(u) if u else None)


@app.post("/api/requests")
@user_required
def create_request():
    rate_limit("order", 5, 60)
    try:
        amount = round(float(request.form.get("amount", "")), 2)
    except ValueError:
        return jsonify(error="مبلغ غير صالح"), 400
    if not (MIN_ORDER_USD <= amount <= MAX_ORDER_USD):
        return jsonify(error=f"المبلغ بين {MIN_ORDER_USD:g} و {MAX_ORDER_USD:g} USDT"), 400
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
    db().execute("""INSERT INTO requests(public_id,user_id,amount_usd,price_mru,rate_used,receipt_path,created_at,updated_at)
                    VALUES(?,?,?,?,?,?,?,?)""",
                 (pid, session["uid"], amount, round(amount * rate, 2), rate, fname, now(), now()))
    return jsonify(ok=True, id=pid)


@app.get("/api/requests")
@user_required
def my_requests():
    rows = db().execute("SELECT * FROM requests WHERE user_id=? ORDER BY id DESC LIMIT 100", (session["uid"],)).fetchall()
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
    return jsonify(admin=bool(session.get("admin")), binance_ready=bn.configured(), mock=bn.MOCK)


@app.get("/api/admin/requests")
@admin_required
def admin_list():
    status = request.args.get("status")
    q = """SELECT r.*, u.name, u.phone FROM requests r JOIN users u ON u.id=r.user_id"""
    rows = db().execute(q + (" WHERE r.status=?" if status else "") + " ORDER BY r.id DESC LIMIT 200",
                        (status,) if status else ()).fetchall()
    out = []
    for r in rows:
        d = card_view(r, reveal=False); d.update(id=r["id"], name=r["name"], phone=r["phone"], reference_no=r["reference_no"])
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


@app.post("/api/admin/requests/<int:rid>/approve")
@admin_required
def admin_approve(rid):
    """الموافقة = شراء البطاقة من Binance وتسليمها. الانتقال إلى processing ذرّي لمنع الشراء المزدوج."""
    if not bn.configured():
        return jsonify(error="مفاتيح Binance غير مضبوطة على الخادم"), 503
    j = request.get_json(silent=True) or {}
    allowed = ["pending", "failed"] + (["review"] if j.get("confirm_not_created") else [])
    d = db()
    r = d.execute("SELECT * FROM requests WHERE id=?", (rid,)).fetchone()
    if not r:
        abort(404)
    spent = d.execute("""SELECT COALESCE(SUM(amount_usd),0) s FROM requests
        WHERE status IN('processing','delivered','review') AND is_mock=0 AND updated_at > ?""",
                      (datetime.fromtimestamp(time.time() - 86400, timezone.utc).isoformat(),)).fetchone()["s"]
    if spent + r["amount_usd"] > DAILY_CAP_USD and not bn.MOCK:
        return jsonify(error=f"تجاوز السقف اليومي ({DAILY_CAP_USD:g} USDT)"), 429
    cur = d.execute(f"UPDATE requests SET status='processing',updated_at=? WHERE id=? AND status IN({','.join('?'*len(allowed))})",
                    (now(), rid, *allowed))
    if cur.rowcount != 1:
        return jsonify(error="الطلب ليس في حالة تسمح بالموافقة (ربما عولج مسبقاً)"), 409
    try:
        res = bn.create_gift_code(r["amount_usd"])
    except bn.BinanceError as e:
        d.execute("UPDATE requests SET status='failed',note=?,updated_at=? WHERE id=?", (str(e)[:200], now(), rid))
        return jsonify(error=str(e)), 502
    except bn.BinanceUnknown as e:
        d.execute("UPDATE requests SET status='review',note=?,updated_at=? WHERE id=?",
                  ("حالة غير مؤكدة: راجع سجل Gift Card في Binance قبل إعادة المحاولة. " + str(e)[:100], now(), rid))
        return jsonify(error="انقطع الاتصال بـ Binance وقد تكون البطاقة أُنشئت. راجع حسابك قبل أي إعادة محاولة."), 504
    d.execute("""UPDATE requests SET status='delivered',gift_code=?,reference_no=?,expires_at=?,is_mock=?,note=NULL,updated_at=? WHERE id=?""",
              (res["code"], res["reference_no"], res["expires_at"], int(res["mock"]), now(), rid))
    return jsonify(ok=True, mock=res["mock"])


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
