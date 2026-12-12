#!/usr/bin/env python3
"""حارس المجمّع (Mall Guard) - نظام منع سرقة البضائع عند بوابات الخروج.

المبدأ: كل منتج عليه وسم (RFID/EAS). الكاشير يمسح الوسم عند الدفع فيصبح "مدفوع".
قارئ البوابة يرسل كل وسم يمرّ؛ إن كان غير مدفوع يُسجَّل إنذار فوري لفريق الأمن.
"""
import hmac
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, g, jsonify, request, send_from_directory

BASE = Path(__file__).resolve().parent
DB_PATH = os.environ.get("MALL_DB", str(BASE / "mall.db"))
# مفتاح الأجهزة (البوابات والكاشير) ومفتاح لوحة الأمن - غيّرهما في الإنتاج
DEVICE_KEY = os.environ.get("MALL_DEVICE_KEY", "device-dev-key")
STAFF_KEY = os.environ.get("MALL_STAFF_KEY", "staff-dev-key")

app = Flask(__name__, static_folder=str(BASE / "static"), static_url_path="/static")

SCHEMA = """
CREATE TABLE IF NOT EXISTS products(
  tag TEXT PRIMARY KEY, name TEXT NOT NULL, store TEXT NOT NULL,
  price REAL NOT NULL, paid INTEGER NOT NULL DEFAULT 0,
  paid_at TEXT, receipt TEXT);
CREATE TABLE IF NOT EXISTS gates(
  id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS alerts(
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, gate TEXT NOT NULL,
  tag TEXT NOT NULL, product TEXT, store TEXT, price REAL,
  status TEXT NOT NULL DEFAULT 'open', note TEXT, resolved_at TEXT);
CREATE TABLE IF NOT EXISTS scans(
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, gate TEXT NOT NULL,
  tag TEXT NOT NULL, result TEXT NOT NULL);
"""


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_):
    d = g.pop("db", None)
    if d:
        d.close()


def init_db():
    c = sqlite3.connect(DB_PATH)
    c.executescript(SCHEMA)
    if not c.execute("SELECT 1 FROM gates").fetchone():
        c.executemany("INSERT INTO gates VALUES(?,?)",
                      [("G1", "البوابة الرئيسية"), ("G2", "بوابة المواقف"), ("G3", "بوابة الطابق الثاني")])
    c.commit()
    c.close()


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _key_ok(given, expected):
    return bool(given) and hmac.compare_digest(given, expected)


def require(kind):
    def deco(fn):
        def wrapper(*a, **kw):
            k = request.headers.get("X-Api-Key", "")
            ok = _key_ok(k, STAFF_KEY) if kind == "staff" else (_key_ok(k, DEVICE_KEY) or _key_ok(k, STAFF_KEY))
            if not ok:
                return jsonify(error="unauthorized"), 401
            return fn(*a, **kw)
        wrapper.__name__ = fn.__name__
        return wrapper
    return deco


# ---------- الأجهزة ----------
@app.post("/api/gate/scan")
@require("device")
def gate_scan():
    """قارئ البوابة: {gate, tags:[...]} -> يرجع alarm=true إن وُجد وسم غير مدفوع."""
    j = request.get_json(silent=True) or {}
    gate = str(j.get("gate", ""))[:20]
    tags = j.get("tags") or ([j["tag"]] if j.get("tag") else [])
    if not gate or not isinstance(tags, list) or not tags or len(tags) > 200:
        return jsonify(error="gate and tags required"), 400
    if not db().execute("SELECT 1 FROM gates WHERE id=?", (gate,)).fetchone():
        return jsonify(error="unknown gate"), 404
    results, alarm = [], False
    for t in tags:
        t = str(t)[:64]
        p = db().execute("SELECT * FROM products WHERE tag=?", (t,)).fetchone()
        if p is None:
            res = "unknown"
        elif p["paid"]:
            res = "ok"
        else:
            res = "unpaid"
            alarm = True
            # لا نكرر إنذارًا مفتوحًا لنفس الوسم والبوابة خلال دقيقة
            dup = db().execute(
                "SELECT 1 FROM alerts WHERE tag=? AND gate=? AND status='open' "
                "AND ts > datetime('now','-1 minute')", (t, gate)).fetchone()
            if not dup:
                db().execute(
                    "INSERT INTO alerts(ts,gate,tag,product,store,price) VALUES(?,?,?,?,?,?)",
                    (now(), gate, t, p["name"], p["store"], p["price"]))
        db().execute("INSERT INTO scans(ts,gate,tag,result) VALUES(?,?,?,?)", (now(), gate, t, res))
        results.append({"tag": t, "result": res})
    db().commit()
    return jsonify(alarm=alarm, results=results)


@app.post("/api/pos/pay")
@require("device")
def pos_pay():
    """الكاشير: {tags:[...]} عند إتمام الدفع."""
    j = request.get_json(silent=True) or {}
    tags = j.get("tags")
    if not isinstance(tags, list) or not tags:
        return jsonify(error="tags required"), 400
    receipt = "R-" + uuid.uuid4().hex[:8].upper()
    paid, missing, total = [], [], 0.0
    for t in tags:
        p = db().execute("SELECT * FROM products WHERE tag=?", (str(t),)).fetchone()
        if not p:
            missing.append(t)
            continue
        db().execute("UPDATE products SET paid=1, paid_at=?, receipt=? WHERE tag=?", (now(), receipt, t))
        paid.append(t)
        total += p["price"]
    db().commit()
    return jsonify(receipt=receipt, paid=paid, unknown=missing, total=total)


# ---------- لوحة الأمن ----------
@app.get("/api/alerts")
@require("staff")
def alerts():
    status = request.args.get("status")
    q, args = "SELECT * FROM alerts", ()
    if status in ("open", "resolved", "false_alarm"):
        q, args = q + " WHERE status=?", (status,)
    rows = db().execute(q + " ORDER BY id DESC LIMIT 200", args).fetchall()
    return jsonify([dict(r) for r in rows])


@app.post("/api/alerts/<int:aid>/resolve")
@require("staff")
def resolve(aid):
    j = request.get_json(silent=True) or {}
    status = j.get("status", "resolved")
    if status not in ("resolved", "false_alarm"):
        return jsonify(error="bad status"), 400
    cur = db().execute("UPDATE alerts SET status=?, note=?, resolved_at=? WHERE id=? AND status='open'",
                       (status, str(j.get("note", ""))[:300], now(), aid))
    db().commit()
    return jsonify(ok=cur.rowcount == 1)


@app.get("/api/stats")
@require("staff")
def stats():
    q = lambda s: db().execute(s).fetchone()[0] or 0
    return jsonify(
        open_alerts=q("SELECT COUNT(*) FROM alerts WHERE status='open'"),
        alerts_today=q("SELECT COUNT(*) FROM alerts WHERE date(ts)=date('now')"),
        prevented_value=q("SELECT SUM(price) FROM alerts WHERE status='resolved'"),
        scans_today=q("SELECT COUNT(*) FROM scans WHERE date(ts)=date('now')"),
        unpaid_items=q("SELECT COUNT(*) FROM products WHERE paid=0"),
    )


@app.get("/api/products")
@require("staff")
def products():
    return jsonify([dict(r) for r in db().execute("SELECT * FROM products ORDER BY store,name")])


@app.post("/api/products")
@require("staff")
def add_product():
    j = request.get_json(silent=True) or {}
    try:
        tag, name, store, price = str(j["tag"])[:64], str(j["name"])[:100], str(j["store"])[:100], float(j["price"])
        if not tag or not name or price < 0:
            raise ValueError
    except (KeyError, ValueError, TypeError):
        return jsonify(error="tag, name, store, price required"), 400
    try:
        db().execute("INSERT INTO products(tag,name,store,price) VALUES(?,?,?,?)", (tag, name, store, price))
        db().commit()
    except sqlite3.IntegrityError:
        return jsonify(error="tag exists"), 409
    return jsonify(ok=True), 201


@app.get("/api/gates")
@require("staff")
def gates():
    return jsonify([dict(r) for r in db().execute("SELECT * FROM gates")])


@app.post("/api/demo/seed")
@require("staff")
def seed():
    items = [("جاكيت جلد", "متجر الأناقة", 450), ("حذاء رياضي", "عالم الرياضة", 320),
             ("هاتف ذكي", "إلكترونيات الصفوة", 2100), ("عطر فاخر", "بيت العطور", 380),
             ("ساعة يد", "إلكترونيات الصفوة", 900), ("حقيبة يد", "متجر الأناقة", 600)]
    for i, (n, s, p) in enumerate(items, 1):
        db().execute("INSERT OR REPLACE INTO products(tag,name,store,price,paid) VALUES(?,?,?,?,0)",
                     (f"TAG{i:04d}", n, s, p))
    db().commit()
    return jsonify(ok=True, tags=[f"TAG{i:04d}" for i in range(1, len(items) + 1)])


@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


init_db()
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
