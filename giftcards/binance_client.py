"""عميل Binance Gift Card (إنشاء كود هدية). المفاتيح تُقرأ من متغيرات البيئة فقط."""
import hashlib
import hmac
import json
import os
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request

API_BASE = os.environ.get("BINANCE_API_BASE", "https://api.binance.com")
API_KEY = os.environ.get("BINANCE_API_KEY", "")
API_SECRET = os.environ.get("BINANCE_API_SECRET", "")
MOCK = os.environ.get("BINANCE_MOCK", "") == "1"


class BinanceError(Exception):
    """رفضت Binance الطلب صراحةً (لم يُنشأ أي كود) — آمن لإعادة المحاولة."""


class BinanceUnknown(Exception):
    """انقطع الاتصال/مهلة: قد يكون الكود أُنشئ فعلاً — تحقق يدوياً قبل أي إعادة."""


def configured() -> bool:
    return MOCK or bool(API_KEY and API_SECRET)


def create_gift_code(amount: float, token: str = "USDT") -> dict:
    """ينشئ كود هدية يخصم من محفظة Funding. يعيد {code, reference_no, expires_at, mock}."""
    if MOCK:
        return {
            "code": "MOCK-" + secrets.token_hex(6).upper(),
            "reference_no": "MOCK" + str(int(time.time())),
            "expires_at": None,
            "mock": True,
        }
    if not (API_KEY and API_SECRET):
        raise BinanceError("مفاتيح Binance غير مضبوطة")
    params = {
        "token": token,
        "amount": ("%.8f" % amount).rstrip("0").rstrip("."),
        "timestamp": int(time.time() * 1000),
        "recvWindow": 10000,
    }
    qs = urllib.parse.urlencode(params)
    sig = hmac.new(API_SECRET.encode(), qs.encode(), hashlib.sha256).hexdigest()
    req = urllib.request.Request(
        f"{API_BASE}/sapi/v1/giftcard/createCode",
        data=f"{qs}&signature={sig}".encode(),
        method="POST",
        headers={"X-MBX-APIKEY": API_KEY, "Content-Type": "application/x-www-form-urlencoded"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            body = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        # رد HTTP صريح من Binance (400/401/...) = لم يُنشأ كود
        try:
            msg = json.loads(e.read().decode()).get("msg", "")
        except Exception:
            msg = ""
        if e.code >= 500:
            raise BinanceUnknown(f"HTTP {e.code}") from e
        raise BinanceError(f"Binance HTTP {e.code}: {msg}") from e
    except Exception as e:  # timeout / شبكة
        raise BinanceUnknown(str(e)) from e

    data = body.get("data") or {}
    if body.get("success") and data.get("code"):
        return {
            "code": data["code"],
            "reference_no": data.get("referenceNo"),
            "expires_at": data.get("expiredTime"),
            "mock": False,
        }
    raise BinanceError(f"Binance: {body.get('message') or body}")
