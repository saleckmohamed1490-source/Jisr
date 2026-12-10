import io, os, tempfile
os.environ.update(GC_DATA_DIR=tempfile.mkdtemp(), BITREFILL_MOCK="1", GC_ADMIN_PASSWORD="adminpass1")
from PIL import Image
import app as A
c = A.app.test_client(); a = A.app.test_client()
def img():
    b = io.BytesIO(); Image.new("RGB", (5, 5)).save(b, "PNG"); b.seek(0); return b
assert c.post("/api/register", json=dict(name="Ali", phone="22212345678", password="secret1")).status_code == 200
assert c.post("/api/requests", data=dict(product_id="nope", package_id="x", receipt=(img(), "r.png"))).status_code == 400  # منتج غير موجود
r = c.post("/api/requests", data=dict(product_id="test-gift-card-code", package_id="test-gift-card-code<&>10", receipt=(img(), "r.png"))); assert r.status_code == 200, r.json
assert "gift_code" not in c.get("/api/requests").json["requests"][0]          # لا كود قبل الموافقة
assert c.post("/api/admin/requests/1/approve").status_code == 401             # الزبون لا يوافق
assert a.post("/api/admin/login", json=dict(username="admin", password="adminpass1")).status_code == 200
assert a.post("/api/admin/requests/1/approve", json={}).status_code == 200
assert a.post("/api/admin/requests/1/approve", json={}).status_code == 409    # لا شراء مزدوج
got = c.get("/api/requests").json["requests"][0]; assert got["status"] == "delivered" and got["gift_code"].startswith("MOCK-")
tok = c.post("/api/login", json=dict(phone="22212345678", password="secret1")).json["token"]
m = A.app.test_client()   # عميل بلا كوكيز، بتوكن فقط (مثل تطبيق الجوال)
assert m.get("/api/requests").status_code == 401
assert m.get("/api/requests", headers={"Authorization": "Bearer " + tok, "Origin": "capacitor://localhost"}).json["requests"][0]["status"] == "delivered"
assert m.get("/api/requests", headers={"Authorization": "Bearer bad"}).status_code == 401
print("OK", got["gift_code"])
