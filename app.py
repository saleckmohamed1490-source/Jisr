#!/usr/bin/env python3
"""
جسر (Jisr) - Money transfer service from Mauritania.

Run locally:   python app.py
Run on Render: gunicorn app:app --bind 0.0.0.0:$PORT

Environment variables:
  JISR_ADMIN_USERNAME   admin login name (default: admin)
  JISR_ADMIN_PASSWORD   admin password; the admin panel stays locked until it is set
  JISR_SECRET           secret key for login sessions (set a long random value)
  JISR_DB               path of the SQLite database (default: /tmp/jisr.db)
  JISR_UPLOADS          folder for receipt images (default: /tmp/jisr_uploads)
"""
import csv
import hmac
import io
import os
import sqlite3
import time
import uuid
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path

from flask import (
    Flask, Response, abort, g, jsonify, request, send_file,
    send_from_directory, session,
)
from PIL import Image

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
DB_PATH = Path(os.environ.get("JISR_DB", "/tmp/jisr.db"))
UPLOAD_DIR = Path(os.environ.get("JISR_UPLOADS", "/tmp/jisr_uploads"))

DB_PATH.parent.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app = Flask(__name__, static_folder=str(STATIC_DIR), static_url_path="/static")
app.secret_key = os.environ.get("JISR_SECRET") or uuid.uuid4().hex + uuid.uuid4().hex
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.environ.get("RENDER") is not None

ADMIN_USERNAME = os.environ.get("JISR_ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.environ.get("JISR_ADMIN_PASSWORD", "")

RATE_LIMIT_WINDOW = 60
ORDER_LIMIT = 5
LOGIN_LIMIT = 10
_attempts = {}

STATUSES = ("new", "done", "rejected")
ALLOWED_IMAGE_FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


# ---------------------------------------------------------------- database

def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(str(DB_PATH))
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def close_db(exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    db = sqlite3.connect(str(DB_PATH))
    db.executescript("""
    CREATE TABLE IF NOT EXISTS countries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name_ar TEXT NOT NULL,
        name_fr TEXT DEFAULT '',
        name_en TEXT DEFAULT '',
        flag TEXT DEFAULT '🏳️',
        currency_code TEXT NOT NULL,
        payout_method_ar TEXT NOT NULL,
        payout_method_fr TEXT DEFAULT '',
        payout_method_en TEXT DEFAULT '',
        rate_per_100 REAL NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payment_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name_ar TEXT NOT NULL,
        name_fr TEXT DEFAULT '',
        name_en TEXT DEFAULT '',
        number TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        public_id TEXT NOT NULL UNIQUE,
        country_id INTEGER NOT NULL,
        amount_mru REAL NOT NULL,
        amount_receive REAL NOT NULL,
        rate_used REAL NOT NULL,
        currency_code TEXT NOT NULL,
        mobile_number TEXT NOT NULL,
        receipt_path TEXT,
        status TEXT NOT NULL DEFAULT 'new',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (country_id) REFERENCES countries(id)
    );
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
    """)
    if db.execute("SELECT COUNT(*) FROM countries").fetchone()[0] == 0:
        db.execute(
            """INSERT INTO countries
            (name_ar, name_fr, name_en, flag, currency_code,
             payout_method_ar, payout_method_fr, payout_method_en,
             rate_per_100, is_active, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)""",
            ("سيراليون", "Sierra Leone", "Sierra Leone", "🇸🇱", "SLE",
             "أورانج موني", "Orange Money", "Orange Money", 53.0, now_iso()),
        )
    if db.execute("SELECT COUNT(*) FROM payment_accounts").fetchone()[0] == 0:
        accounts = [
            ("بنكيلي", "Bankily", "Bankily", "24162122", 0),
            ("سداد", "Sedad", "Sedad", "24162122", 1),
            ("مصريفي", "Masrivi", "Masrivi", "37202223", 2),
        ]
        for name_ar, name_fr, name_en, number, order in accounts:
            db.execute(
                """INSERT INTO payment_accounts
                (name_ar, name_fr, name_en, number, is_active, sort_order, created_at)
                VALUES (?, ?, ?, ?, 1, ?, ?)""",
                (name_ar, name_fr, name_en, number, order, now_iso()),
            )
    db.commit()
    db.close()


init_db()


# ---------------------------------------------------------------- helpers

def client_ip():
    forwarded = request.headers.get("X-Forwarded-For", "")
    return forwarded.split(",")[0].strip() if forwarded else (request.remote_addr or "?")


def too_many(kind, limit):
    key = (kind, client_ip())
    now = time.time()
    recent = [ts for ts in _attempts.get(key, []) if now - ts < RATE_LIMIT_WINDOW]
    if len(recent) >= limit:
        _attempts[key] = recent
        return True
    recent.append(now)
    _attempts[key] = recent
    return False


def err(key, status=400):
    return jsonify({"ok": False, "error": key}), status


def row_dict(row):
    return {k: row[k] for k in row.keys()}


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("admin"):
            return err("unauthorized", 401)
        return fn(*args, **kwargs)
    return wrapper


def to_float(value):
    try:
        number = float(str(value).replace(",", ".").strip())
    except (TypeError, ValueError):
        return None
    return number if number == number and number not in (float("inf"), float("-inf")) else None


def clean_text(value, max_len=80):
    return str(value or "").strip()[:max_len]


# ---------------------------------------------------------------- pages

@app.get("/")
def index():
    return send_from_directory(STATIC_DIR, "index.html")


@app.get("/admin")
def admin_page():
    return send_from_directory(STATIC_DIR, "admin.html")


@app.get("/healthz")
def healthz():
    return jsonify({"ok": True})


# ---------------------------------------------------------------- public API

@app.get("/api/countries")
def api_countries():
    rows = get_db().execute(
        "SELECT * FROM countries WHERE is_active = 1 ORDER BY sort_order, id"
    ).fetchall()
    return jsonify({"ok": True, "countries": [row_dict(r) for r in rows]})


@app.get("/api/payment-accounts")
def api_payment_accounts():
    rows = get_db().execute(
        "SELECT id, name_ar, name_fr, name_en, number FROM payment_accounts "
        "WHERE is_active = 1 ORDER BY sort_order, id"
    ).fetchall()
    return jsonify({"ok": True, "accounts": [row_dict(r) for r in rows]})


@app.post("/api/orders")
def api_create_order():
    if too_many("order", ORDER_LIMIT):
        return err("spam_error", 429)

    db = get_db()
    country = db.execute(
        "SELECT * FROM countries WHERE id = ? AND is_active = 1",
        (request.form.get("country_id", type=int),),
    ).fetchone()
    if country is None:
        return err("error_country")

    amount = to_float(request.form.get("amount_mru"))
    if amount is None or amount <= 0 or amount > 10_000_000:
        return err("error_amount")

    number = "".join(ch for ch in request.form.get("mobile_number", "") if ch.isdigit() or ch == "+")
    digits = number.lstrip("+")
    if not (7 <= len(digits) <= 15) or not digits.isdigit():
        return err("error_number")

    receipt = request.files.get("receipt")
    if receipt is None or not receipt.filename:
        return err("error_receipt")
    try:
        image = Image.open(receipt.stream)
        image.verify()
        receipt.stream.seek(0)
        image = Image.open(receipt.stream)
        ext = ALLOWED_IMAGE_FORMATS.get(image.format)
        if ext is None:
            return err("invalid_file")
    except Exception:
        return err("invalid_file")

    public_id = uuid.uuid4().hex[:10].upper()
    filename = f"{public_id}.{ext}"
    if image.mode not in ("RGB", "L") and ext == "jpg":
        image = image.convert("RGB")
    image.save(UPLOAD_DIR / filename)

    rate = float(country["rate_per_100"])
    receive = round(amount * rate / 100, 2)
    stamp = now_iso()
    db.execute(
        """INSERT INTO orders
        (public_id, country_id, amount_mru, amount_receive, rate_used,
         currency_code, mobile_number, receipt_path, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)""",
        (public_id, country["id"], amount, receive, rate, country["currency_code"],
         number, filename, stamp, stamp),
    )
    db.commit()
    return jsonify({"ok": True, "order_id": public_id, "amount_receive": receive})


@app.errorhandler(413)
def too_large(_e):
    return err("file_too_large", 413)


# ---------------------------------------------------------------- admin auth

@app.get("/api/admin/me")
def api_admin_me():
    return jsonify({
        "ok": True,
        "logged_in": bool(session.get("admin")),
        "configured": bool(ADMIN_PASSWORD),
    })


@app.post("/api/admin/login")
def api_admin_login():
    if not ADMIN_PASSWORD:
        return err("admin_not_configured", 503)
    if too_many("login", LOGIN_LIMIT):
        return err("spam_error", 429)
    data = request.get_json(silent=True) or {}
    user_ok = hmac.compare_digest(str(data.get("username", "")), ADMIN_USERNAME)
    pass_ok = hmac.compare_digest(str(data.get("password", "")), ADMIN_PASSWORD)
    if not (user_ok and pass_ok):
        return err("login_failed", 401)
    session.clear()
    session["admin"] = True
    session.permanent = True
    return jsonify({"ok": True})


@app.post("/api/admin/logout")
def api_admin_logout():
    session.clear()
    return jsonify({"ok": True})


# ---------------------------------------------------------------- admin: orders

ORDER_SELECT = """
    SELECT o.*, c.name_ar AS country_name_ar, c.name_fr AS country_name_fr,
           c.name_en AS country_name_en, c.flag AS country_flag
    FROM orders o JOIN countries c ON c.id = o.country_id
"""


@app.get("/api/admin/orders")
@admin_required
def api_admin_orders():
    where, params = [], []
    status = request.args.get("status")
    if status in STATUSES:
        where.append("o.status = ?")
        params.append(status)
    country_id = request.args.get("country_id", type=int)
    if country_id:
        where.append("o.country_id = ?")
        params.append(country_id)
    sql = ORDER_SELECT + (" WHERE " + " AND ".join(where) if where else "") + \
        " ORDER BY o.created_at DESC, o.id DESC LIMIT 500"
    db = get_db()
    rows = db.execute(sql, params).fetchall()
    stats = db.execute("""
        SELECT
          SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_count,
          COUNT(*) AS all_count,
          COALESCE(SUM(CASE WHEN status = 'done' THEN amount_mru END), 0) AS mru_total
        FROM orders
    """).fetchone()
    per_currency = db.execute("""
        SELECT currency_code, SUM(amount_receive) AS total
        FROM orders WHERE status = 'done' GROUP BY currency_code
    """).fetchall()
    return jsonify({
        "ok": True,
        "orders": [row_dict(r) for r in rows],
        "stats": {
            "new": stats["new_count"] or 0,
            "all": stats["all_count"] or 0,
            "mru": stats["mru_total"] or 0,
            "transferred": [row_dict(r) for r in per_currency],
        },
    })


@app.post("/api/admin/orders/<public_id>/status")
@admin_required
def api_admin_order_status(public_id):
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in STATUSES:
        return err("error_generic")
    db = get_db()
    cur = db.execute(
        "UPDATE orders SET status = ?, updated_at = ? WHERE public_id = ?",
        (status, now_iso(), public_id),
    )
    db.commit()
    if cur.rowcount == 0:
        return err("not_found", 404)
    return jsonify({"ok": True})


@app.get("/api/admin/orders/<public_id>/receipt")
@admin_required
def api_admin_receipt(public_id):
    row = get_db().execute(
        "SELECT receipt_path FROM orders WHERE public_id = ?", (public_id,)
    ).fetchone()
    if row is None or not row["receipt_path"]:
        abort(404)
    path = (UPLOAD_DIR / row["receipt_path"]).resolve()
    if path.parent != UPLOAD_DIR.resolve() or not path.exists():
        abort(404)
    return send_file(path)


@app.get("/api/admin/orders.csv")
@admin_required
def api_admin_orders_csv():
    rows = get_db().execute(ORDER_SELECT + " ORDER BY o.created_at DESC").fetchall()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["id", "date", "country", "amount_mru", "rate_per_100",
                     "amount_receive", "currency", "mobile_number", "status"])
    for r in rows:
        writer.writerow([r["public_id"], r["created_at"], r["country_name_en"] or r["country_name_ar"],
                         r["amount_mru"], r["rate_used"], r["amount_receive"],
                         r["currency_code"], r["mobile_number"], r["status"]])
    return Response(
        "\ufeff" + buffer.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=jisr-orders.csv"},
    )


# ---------------------------------------------------------------- admin: countries

COUNTRY_FIELDS = ("name_ar", "name_fr", "name_en", "flag", "currency_code",
                  "payout_method_ar", "payout_method_fr", "payout_method_en")


def country_from_json(data):
    values = {f: clean_text(data.get(f)) for f in COUNTRY_FIELDS}
    values["currency_code"] = values["currency_code"].upper()[:6]
    values["flag"] = values["flag"] or "🏳️"
    rate = to_float(data.get("rate_per_100"))
    if not values["name_ar"] or not values["currency_code"] or not values["payout_method_ar"]:
        return None, "error_required"
    if rate is None or rate <= 0:
        return None, "error_amount"
    values["rate_per_100"] = rate
    values["is_active"] = 1 if data.get("is_active", True) else 0
    values["sort_order"] = int(to_float(data.get("sort_order")) or 0)
    return values, None


@app.get("/api/admin/countries")
@admin_required
def api_admin_countries():
    rows = get_db().execute("SELECT * FROM countries ORDER BY sort_order, id").fetchall()
    return jsonify({"ok": True, "countries": [row_dict(r) for r in rows]})


@app.post("/api/admin/countries")
@admin_required
def api_admin_country_create():
    values, error = country_from_json(request.get_json(silent=True) or {})
    if error:
        return err(error)
    values["created_at"] = now_iso()
    cols = ", ".join(values)
    marks = ", ".join("?" for _ in values)
    db = get_db()
    db.execute(f"INSERT INTO countries ({cols}) VALUES ({marks})", list(values.values()))
    db.commit()
    return jsonify({"ok": True})


@app.put("/api/admin/countries/<int:country_id>")
@admin_required
def api_admin_country_update(country_id):
    values, error = country_from_json(request.get_json(silent=True) or {})
    if error:
        return err(error)
    sets = ", ".join(f"{k} = ?" for k in values)
    db = get_db()
    db.execute(f"UPDATE countries SET {sets} WHERE id = ?", [*values.values(), country_id])
    db.commit()
    return jsonify({"ok": True})


@app.delete("/api/admin/countries/<int:country_id>")
@admin_required
def api_admin_country_delete(country_id):
    db = get_db()
    used = db.execute("SELECT COUNT(*) FROM orders WHERE country_id = ?", (country_id,)).fetchone()[0]
    if used:
        db.execute("UPDATE countries SET is_active = 0 WHERE id = ?", (country_id,))
    else:
        db.execute("DELETE FROM countries WHERE id = ?", (country_id,))
    db.commit()
    return jsonify({"ok": True, "deactivated_only": bool(used)})


# ---------------------------------------------------------------- admin: payment accounts

def account_from_json(data):
    values = {f: clean_text(data.get(f)) for f in ("name_ar", "name_fr", "name_en")}
    values["number"] = clean_text(data.get("number"), 40)
    if not values["name_ar"] or not values["number"]:
        return None, "error_required"
    values["is_active"] = 1 if data.get("is_active", True) else 0
    values["sort_order"] = int(to_float(data.get("sort_order")) or 0)
    return values, None


@app.get("/api/admin/payment-accounts")
@admin_required
def api_admin_accounts():
    rows = get_db().execute("SELECT * FROM payment_accounts ORDER BY sort_order, id").fetchall()
    return jsonify({"ok": True, "accounts": [row_dict(r) for r in rows]})


@app.post("/api/admin/payment-accounts")
@admin_required
def api_admin_account_create():
    values, error = account_from_json(request.get_json(silent=True) or {})
    if error:
        return err(error)
    values["created_at"] = now_iso()
    cols = ", ".join(values)
    marks = ", ".join("?" for _ in values)
    db = get_db()
    db.execute(f"INSERT INTO payment_accounts ({cols}) VALUES ({marks})", list(values.values()))
    db.commit()
    return jsonify({"ok": True})


@app.put("/api/admin/payment-accounts/<int:account_id>")
@admin_required
def api_admin_account_update(account_id):
    values, error = account_from_json(request.get_json(silent=True) or {})
    if error:
        return err(error)
    sets = ", ".join(f"{k} = ?" for k in values)
    db = get_db()
    db.execute(f"UPDATE payment_accounts SET {sets} WHERE id = ?", [*values.values(), account_id])
    db.commit()
    return jsonify({"ok": True})


@app.delete("/api/admin/payment-accounts/<int:account_id>")
@admin_required
def api_admin_account_delete(account_id):
    db = get_db()
    db.execute("DELETE FROM payment_accounts WHERE id = ?", (account_id,))
    db.commit()
    return jsonify({"ok": True})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
