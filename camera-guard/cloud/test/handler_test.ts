// deno-lint-ignore-file no-explicit-any
import postgres from "npm:postgres@3.4.4";
import { handle } from "../supabase/functions/cg-api/handler.ts";

const sql = postgres(Deno.env.get("CG_TEST_DB")!, { max: 2 });
const files = new Map<string, Uint8Array>();
const removed: string[] = [];
const storage = {
  upload: (p: string, b: Uint8Array) => { files.set(p, b); return Promise.resolve(); },
  remove: (ps: string[]) => { ps.forEach((p) => { files.delete(p); removed.push(p); }); return Promise.resolve(); },
  signedUrls: (ps: string[]) => Promise.resolve(Object.fromEntries(ps.map((p) => [p, "https://fake.test/" + p]))),
};
const deps = { sql, storage, inviteCode: "INVITE-123", keepAlerts: 3 };
let n = 0;
const call = async (body: any, h: Record<string, string> = {}, d = deps) => {
  const r = await handle(new Request("http://x/", {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${(++n % 250) + 1}`, ...h },
    body: JSON.stringify(body),
  }), d);
  return { status: r.status, body: await r.json().catch(() => null) as any };
};
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]);
const upload = async (key: string, camera: string, bytes: Uint8Array = JPEG, fname = "a.jpg") => {
  const fd = new FormData();
  fd.set("camera", camera);
  fd.set("image", new File([bytes as unknown as BlobPart], fname, { type: "image/jpeg" }));
  const r = await handle(new Request("http://x/", { method: "POST", headers: { "x-site-key": key }, body: fd }), deps);
  return { status: r.status, body: await r.json().catch(() => null) as any };
};
const T = (t: string) => ({ "x-cg-token": t });

Deno.test("cg-api end to end", async (t) => {
  let tokA = "", tokB = "", siteA = "", keyA = "", alertId = "";

  await t.step("CORS preflight", async () => {
    const r = await handle(new Request("http://x/", { method: "OPTIONS" }), deps);
    if (r.status !== 204 || r.headers.get("access-control-allow-origin") !== "*") throw new Error("cors");
  });
  await t.step("GET مرفوض", async () => {
    const r = await handle(new Request("http://x/", { method: "GET" }), deps);
    if (r.status !== 405) throw new Error("expected 405");
  });
  await t.step("التسجيل مغلق إذا لا يوجد رمز دعوة", async () => {
    const r = await call({ action: "signup", email: "a@x.com", password: "password1", invite: "" }, {}, { ...deps, inviteCode: "" });
    if (r.status !== 403) throw new Error("expected 403");
  });
  await t.step("تسجيل: رمز دعوة خاطئ / بريد سيئ / كلمة ضعيفة", async () => {
    if ((await call({ action: "signup", email: "a@x.com", password: "password1", invite: "bad" })).status !== 403) throw new Error("invite");
    if ((await call({ action: "signup", email: "not-an-email", password: "password1", invite: "INVITE-123" })).status !== 400) throw new Error("email");
    if ((await call({ action: "signup", email: "a@x.com", password: "short", invite: "INVITE-123" })).status !== 400) throw new Error("pw");
  });
  await t.step("تسجيل ناجح + تكرار البريد", async () => {
    const r = await call({ action: "signup", email: "A@X.com", password: "password1", invite: "INVITE-123" });
    if (r.status !== 200 || !r.body.token) throw new Error(JSON.stringify(r));
    tokA = r.body.token;
    if ((await call({ action: "signup", email: "a@x.com", password: "password1", invite: "INVITE-123" })).status !== 409) throw new Error("dup");
    const rb = await call({ action: "signup", email: "b@x.com", password: "password2", invite: "INVITE-123" });
    tokB = rb.body.token;
  });
  await t.step("كلمة المرور مشفّرة bcrypt", async () => {
    const [u] = await sql`select pw_hash, email from camera_guard.users where email = 'a@x.com'`;
    if (!u.pw_hash.startsWith("$2") || u.pw_hash.includes("password1")) throw new Error("not hashed");
  });
  await t.step("دخول صحيح وخاطئ", async () => {
    if ((await call({ action: "login", email: "a@x.com", password: "password1" })).status !== 200) throw new Error("login ok");
    if ((await call({ action: "login", email: "a@x.com", password: "wrong-pass" })).status !== 401) throw new Error("login bad");
  });
  await t.step("حدّ المحاولات الفاشلة", async () => {
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await call({ action: "login", email: "victim@x.com", password: "x" + i })).status;
    if (last !== 429) throw new Error("expected 429, got " + last);
  });
  await t.step("بلا رمز = 401، رمز مزوَّر = 401", async () => {
    if ((await call({ action: "sites" })).status !== 401) throw new Error("no token");
    if ((await call({ action: "sites" }, T("x".repeat(43)))).status !== 401) throw new Error("fake token");
  });
  await t.step("إنشاء موقع: المفتاح يظهر مرة، ولا تُعاد البصمة", async () => {
    const r = await call({ action: "site_create", name: "مجمّع النور" }, T(tokA));
    if (r.status !== 200 || !r.body.key.startsWith("cgk_")) throw new Error(JSON.stringify(r));
    siteA = r.body.site.id; keyA = r.body.key;
    const l = await call({ action: "sites" }, T(tokA));
    if (l.body.sites.length !== 1 || JSON.stringify(l.body).includes("ingest_key_hash") || JSON.stringify(l.body).includes(keyA)) throw new Error("leak");
    const [row] = await sql`select ingest_key_hash from camera_guard.sites where id = ${siteA}`;
    if (row.ingest_key_hash === keyA) throw new Error("key stored in clear");
  });
  await t.step("استقبال إنذار: مفتاح خاطئ / ليس JPEG / ناجح", async () => {
    if ((await upload("cgk_" + "z".repeat(43), "الباب")).status !== 401) throw new Error("bad key");
    if ((await upload(keyA, "الباب", new Uint8Array([1, 2, 3, 4, 5, 6]), "a.png")).status !== 400) throw new Error("not jpeg");
    const big = new Uint8Array(1_600_000); big.set(JPEG);
    if ((await upload(keyA, "الباب", big)).status !== 413) throw new Error("too big");
    const r = await upload(keyA, "الباب الرئيسي");
    if (r.status !== 200 || !r.body.id) throw new Error(JSON.stringify(r));
    alertId = r.body.id;
    if (files.size !== 1) throw new Error("image not stored");
  });
  await t.step("heartbeat يحدّث last_seen", async () => {
    const r = await handle(new Request("http://x/", { method: "POST", headers: { "x-site-key": keyA, "content-type": "application/json" }, body: '{"action":"heartbeat"}' }), deps);
    if (r.status !== 200) throw new Error("hb");
    const l = await call({ action: "sites" }, T(tokA));
    if (!l.body.sites[0].last_seen) throw new Error("last_seen empty");
  });
  await t.step("قائمة الإنذارات مع رابط الصورة والإحصاء", async () => {
    const r = await call({ action: "alerts" }, T(tokA));
    const it = r.body.items[0];
    if (r.body.items.length !== 1 || it.camera !== "الباب الرئيسي" || !it.image_url.startsWith("https://fake.test/") || r.body.stats.total !== 1) throw new Error(JSON.stringify(r));
    if (JSON.stringify(r.body).includes("image_path")) throw new Error("path leaked");
  });
  await t.step("عزل المستخدمين: ب لا يرى ولا يعدّل ولا يحذف إنذارات أ", async () => {
    const r = await call({ action: "alerts" }, T(tokB));
    if (r.body.items.length !== 0) throw new Error("B sees A alerts");
    if ((await call({ action: "alert_label", id: alertId, label: "real" }, T(tokB))).status !== 404) throw new Error("B labeled");
    if ((await call({ action: "alert_delete", id: alertId }, T(tokB))).status !== 404) throw new Error("B deleted");
    if ((await call({ action: "site_delete", id: siteA }, T(tokB))).status !== 404) throw new Error("B deleted site");
    if ((await call({ action: "alerts", site_id: siteA }, T(tokB))).body.items.length !== 0) throw new Error("B by site_id");
  });
  await t.step("تصنيف الإنذار + إدخال سيئ", async () => {
    if ((await call({ action: "alert_label", id: alertId, label: "real" }, T(tokA))).status !== 200) throw new Error("label");
    const r = await call({ action: "alerts" }, T(tokA));
    if (r.body.stats.real !== 1) throw new Error("stats");
    if ((await call({ action: "alert_label", id: alertId, label: "evil" }, T(tokA))).status !== 400) throw new Error("bad label");
    if ((await call({ action: "alerts", site_id: "' or 1=1 --" }, T(tokA))).status !== 400) throw new Error("bad uuid");
  });
  await t.step("حقن SQL في اسم الكاميرا يُخزَّن نصًّا عاديًا", async () => {
    const evil = "x'); drop table camera_guard.users;--";
    const r = await upload(keyA, evil);
    if (r.status !== 200) throw new Error(JSON.stringify(r));
    const [c] = await sql`select count(*)::int n from camera_guard.users`;
    if (c.n < 2) throw new Error("users table damaged");
  });
  await t.step("تقليم الإنذارات القديمة (الحد 3) وحذف صورها", async () => {
    for (let i = 0; i < 4; i++) await upload(keyA, "cam" + i);
    const [c] = await sql`select count(*)::int n from camera_guard.alerts where site_id = ${siteA}`;
    if (c.n !== 3) throw new Error("kept " + c.n);
    if (removed.length < 1) throw new Error("old images not removed");
    if (files.size !== 3) throw new Error("files " + files.size);
  });
  await t.step("حذف إنذار يحذف صورته", async () => {
    const r = await call({ action: "alerts" }, T(tokA));
    const before = files.size;
    await call({ action: "alert_delete", id: r.body.items[0].id }, T(tokA));
    if (files.size !== before - 1) throw new Error("image not removed");
  });
  await t.step("حدّ معدل الإنذارات (20 في الدقيقة)", async () => {
    deps.keepAlerts = 500;                 // مثل الإنتاج: التقليم لا يمسح ما يلزم لعدّ المعدل
    let last = 0;
    for (let i = 0; i < 25; i++) last = (await upload(keyA, "spam")).status;
    if (last !== 429) throw new Error("expected 429, got " + last);
  });
  await t.step("حذف الموقع يحذف إنذاراته وصوره", async () => {
    if ((await call({ action: "site_delete", id: siteA }, T(tokA))).status !== 200) throw new Error("del");
    const [c] = await sql`select count(*)::int n from camera_guard.alerts`;
    if (c.n !== 0 || files.size !== 0) throw new Error("orphans");
    if ((await upload(keyA, "x")).status !== 401) throw new Error("old key still works");
  });
  await t.step("بحث عن كاميرات من الموقع عبر الوكيل", async () => {
    const site = (await call({ action: "site_create", name: "S2" }, T(tokA))).body;
    const sid = site.site.id, key = site.key;
    const site_ = (k: string, b: any) => handle(new Request("http://x/", { method: "POST", headers: { "x-site-key": k, "content-type": "application/json" }, body: JSON.stringify(b) }), deps).then(async (r) => ({ status: r.status, body: await r.json() as any }));
    if ((await call({ action: "scan_start", site_id: sid }, T(tokB))).status !== 404) throw new Error("user B can scan A's site");
    if ((await call({ action: "scan_status", site_id: sid }, T(tokB))).status !== 404) throw new Error("user B reads A's site");
    if ((await call({ action: "scan_start", site_id: sid }, T(tokA))).status !== 200) throw new Error("start");
    if ((await call({ action: "scan_start", site_id: sid }, T(tokA))).status !== 409) throw new Error("dup scan allowed");
    const st = await call({ action: "scan_status", site_id: sid }, T(tokA));
    if (st.body.scan.status !== "pending") throw new Error("not pending");
    const poll = await site_(key, { action: "poll", cameras: [{ id: "a1", name: "باب", enabled: true, status: "يعمل", zones: true, evil: "x" }] });
    if (poll.body.commands.length !== 1 || poll.body.commands[0].payload.user !== "") throw new Error("poll " + JSON.stringify(poll.body));
    if (poll.body.interval !== 2) throw new Error("interval");
    const again = await site_(key, { action: "poll" });
    if (again.body.commands.length !== 0) throw new Error("command delivered twice");
    const cid = poll.body.commands[0].id;
    const rep = await site_(key, { action: "report", id: cid, status: "done", result: { found: [{ ip: "192.168.1.9", port: 554, status: "ready", name: "Cam", onvif: true, url: "rtsp://a:SECRET@1.1.1.1/x" }] } });
    if (rep.status !== 200) throw new Error("report");
    const done = await call({ action: "scan_status", site_id: sid }, T(tokA));
    if (done.body.scan.status !== "done" || done.body.scan.result.found[0].ip !== "192.168.1.9") throw new Error("result");
    if (JSON.stringify(done.body).includes("SECRET")) throw new Error("url leaked");
    if (!done.body.agent_online || done.body.cameras[0].name !== "باب" || "evil" in done.body.cameras[0]) throw new Error("cams/online");
    // كلمة سر الكاميرا لا تبقى مخزنة
    const [raw] = await sql`select payload from camera_guard.commands where id = ${cid}`;
    if ("pass" in raw.payload) throw new Error("password kept");
    // إضافة كاميرا + عنوان خاطئ
    if ((await call({ action: "cam_add", site_id: sid, ip: "x.y", name: "n" }, T(tokA))).status !== 400) throw new Error("bad ip");
    const add = await call({ action: "cam_add", site_id: sid, ip: "192.168.1.9", name: "كاميرا" }, T(tokA));
    const p2 = await site_(key, { action: "poll" });
    if (p2.body.commands[0].kind !== "add_camera" || p2.body.commands[0].payload.ip !== "192.168.1.9") throw new Error("add cmd");
    await site_(key, { action: "report", id: add.body.id, status: "done", result: { ok: true, name: "كاميرا", junk: 1 } });
    const cs = await call({ action: "cmd_status", id: add.body.id }, T(tokA));
    if (cs.body.status !== "done" || "junk" in cs.body.result) throw new Error("cmd_status");
    // عزل: مفتاح موقع آخر لا يبلّغ عن أمر ليس له
    const other = (await call({ action: "site_create", name: "S3" }, T(tokA))).body;
    await site_(other.key, { action: "poll" });
    if ((await site_(other.key, { action: "report", id: add.body.id, status: "done", result: {} })).status !== 404) throw new Error("cross-site report");
    // أمر عالق يُنهى
    await sql`update camera_guard.commands set status='pending', created_at = now() - interval '5 minutes' where id = ${add.body.id}`;
    const ex = await call({ action: "scan_status", site_id: sid }, T(tokA));
    const [e] = await sql`select status from camera_guard.commands where id = ${add.body.id}`;
    if (e.status !== "error") throw new Error("stale not expired " + ex.status);
    // غريب لا يرى موقعي
    if ((await call({ action: "scan_status", site_id: sid }, T("z".repeat(30)))).status !== 401) throw new Error("no auth");
    await call({ action: "site_delete", id: sid }, T(tokA)); await call({ action: "site_delete", id: other.site.id }, T(tokA));
  });
  await t.step("تسجيل الخروج يُبطل الرمز", async () => {
    if ((await call({ action: "logout" }, T(tokB))).status !== 200) throw new Error("logout");
    if ((await call({ action: "sites" }, T(tokB))).status !== 401) throw new Error("token alive");
  });
  await t.step("anon/authenticated لا يصلان للمخطط", async () => {
    const [p] = await sql`select has_schema_privilege('anon','camera_guard','USAGE') a, has_schema_privilege('authenticated','camera_guard','USAGE') b`;
    if (p.a || p.b) throw new Error("schema exposed");
    const t = await sql`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='camera_guard' and c.relkind='r' and not c.relrowsecurity`;
    if (t.length) throw new Error("RLS missing on " + t.map((x: any) => x.relname));
  });
  await sql.end();
});
