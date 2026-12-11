"""عميل Bitrefill (توثيق: docs.bitrefill.com). المفتاح من متغير البيئة فقط."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("BITREFILL_API_BASE", "https://api.bitrefill.com/v2").rstrip("/")
KEY = os.environ.get("BITREFILL_API_KEY", "")
MOCK = os.environ.get("BITREFILL_MOCK", "") == "1"
TEST = os.environ.get("BITREFILL_TEST", "") == "1" or MOCK   # يُظهر منتجات الاختبار المجانية


class BitrefillError(Exception):
    """رفض صريح (4xx) — لم يُنشأ شيء، آمن لإعادة المحاولة."""


class BitrefillUnknown(Exception):
    """مهلة/5xx — قد تكون الفاتورة أُنشئت: لا تُعد المحاولة قبل التحقق."""


def configured():
    return MOCK or bool(KEY)


def _call(method, path, body=None, params=None, timeout=20):
    url = BASE + path + ("?" + urllib.parse.urlencode(params) if params else "")
    req = urllib.request.Request(url, method=method, headers={
        "Authorization": f"Bearer {KEY}", "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "GIFTO/1.0 (+https://gifto-05az.onrender.com)"},
        data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read().decode()); msg = j.get("message") or j.get("error") or j
        except Exception:
            msg = ""
        if e.code >= 500 or e.code == 429:
            raise BitrefillUnknown(f"HTTP {e.code}") from e
        raise BitrefillError(f"Bitrefill HTTP {e.code}: {msg}") from e
    except Exception as e:
        raise BitrefillUnknown(str(e)) from e


def _slim(p):
    """يحوّل منتج Bitrefill إلى شكل مبسّط للواجهة."""
    pk = []
    for x in (p.get("packages") or []):
        try:
            pk.append({"id": x.get("id") or x.get("package_id"), "value": float(x["value"])})
        except (TypeError, ValueError, KeyError):
            continue   # باقات غير نقدية (إنترنت/اشتراكات)
    rg = p.get("range") or None
    if rg:
        try:
            rg = {k: float(v) for k, v in rg.items() if v is not None}
            if "min" not in rg or "max" not in rg:
                rg = None
        except (TypeError, ValueError):
            rg = None
    return {"id": p["id"], "name": p.get("name"), "image": f"https://cdn.bitrefill.com/primg/w250i1/{urllib.parse.quote(p['id'], safe='')}.webp", "country": p.get("country_code"),
            "currency": p.get("currency"), "in_stock": p.get("in_stock", True), "packages": pk, "range": rg}


def _mk(pid, name, vals, rng=None):
    return {"id": pid, "name": name, "currency": "USD", "in_stock": True, "country": "US", "image": None,
            "packages": [{"id": f"{pid}<&>{v}", "value": v} for v in vals], "range": rng}


_MOCK_PRODUCTS = [_mk("test-gift-card-code", "Test Gift Card (تجريبي)", (5, 10, 25)),
                  _mk("steam-us", "Steam", (5, 10, 20, 50)), _mk("amazon-us", "Amazon.com", (10, 25, 50, 100)),
                  _mk("netflix-us", "Netflix", (15, 25, 50)), _mk("psn-us", "PlayStation Store", (10, 25, 50)),
                  _mk("spotify-us", "Spotify", (10, 30)), _mk("google-play-us", "Google Play", (10, 25, 50)),
                  _mk("apple-us", "Apple Gift Card", (10, 25, 50), {"min": 5, "max": 100, "step": 1}),
                  _mk("xbox-us", "Xbox", (10, 25, 50)), _mk("roblox-us", "Roblox", (10, 25))]


def search_products(q):
    if MOCK:
        return [p for p in _MOCK_PRODUCTS if q.lower() in p["name"].lower() or q.lower() in p["id"]]
    params = {"q": q, "limit": 20}
    if TEST:
        params["include_test_products"] = "true"
    return [_slim(p) for p in _call("GET", "/products/search", params=params).get("data", [])]


def list_all(max_pages=80):
    """يجلب كل المنتجات (بطاقات الهدايا) صفحةً صفحة. حصة Bitrefill: 1000 طلب/ساعة، لذلك يُخزَّن الناتج."""
    if MOCK:
        return list(_MOCK_PRODUCTS)
    out, seen, start = [], set(), 0
    for _ in range(max_pages):
        params = {"limit": 50, "start": start, "type": "gift_card"}
        if TEST:
            params["include_test_products"] = "true"
        try:
            data = _call("GET", "/products", params=params, timeout=30).get("data", [])
        except BitrefillError:
            if "type" not in params:
                raise
            params.pop("type")   # بعض الحسابات لا تدعم الفلتر
            data = _call("GET", "/products", params=params, timeout=30).get("data", [])
        new = [p for p in data if p.get("id") not in seen]
        if not new:
            break
        for p in new:
            seen.add(p["id"])
            try:
                out.append(_slim(p))
            except Exception:
                continue
        if len(data) < 50:
            break
        start += 50
    return out


def get_product(pid):
    if MOCK:
        return next((p for p in _MOCK_PRODUCTS if p["id"] == pid), None)
    try:
        d = _call("GET", f"/products/{urllib.parse.quote(pid, safe='')}").get("data")
    except BitrefillError:
        return None
    return _slim(d) if d else None


def create_invoice(product_id, package_id=None, value=None):
    """ينشئ فاتورة ويدفعها فوراً من رصيد الحساب. يعيد معرّف الفاتورة."""
    if MOCK:
        return "mock-" + str(int(time.time() * 1000))
    item = {"product_id": product_id, "quantity": 1}
    if package_id:
        item["package_id"] = package_id
    else:
        item["value"] = value
    d = _call("POST", "/invoices", {"products": [item], "payment_method": "balance", "auto_pay": True}).get("data") or {}
    if not d.get("id"):
        raise BitrefillError("ردّ Bitrefill بلا معرّف فاتورة")
    return d["id"]


def fetch_result(invoice_id):
    """يعيد (state, payload): state ∈ delivered | pending | failed."""
    if MOCK:
        return "delivered", {"code": "MOCK-" + invoice_id[-8:].upper(), "pin": None, "link": None, "instructions": "كود تجريبي"}
    inv = _call("GET", f"/invoices/{invoice_id}").get("data") or {}
    status = inv.get("status")
    if status in ("denied", "payment_error", "blocked"):
        return "failed", {"error": f"حالة الفاتورة: {status}"}
    orders = inv.get("orders") or []
    if status == "complete" and orders:
        o = orders[0]
        if o.get("status") == "failed":
            return "failed", {"error": "فشل تسليم الطلب"}
        ri = o.get("redemption_info")
        if not ri and o.get("id"):
            ri = (_call("GET", f"/orders/{o['id']}").get("data") or {}).get("redemption_info")
        if ri and (ri.get("code") or ri.get("link")):
            return "delivered", {k: ri.get(k) for k in ("code", "pin", "link", "instructions", "expiration_date")}
    return "pending", {}


def wait_result(invoice_id, seconds=25):
    end = time.time() + seconds
    while True:
        state, data = fetch_result(invoice_id)
        if state != "pending" or time.time() > end:
            return state, data
        time.sleep(2)
