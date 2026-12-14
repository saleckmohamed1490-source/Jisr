// deno-lint-ignore-file no-explicit-any
// منطق واجهة حارس الكاميرا السحابية. مفصول عن index.ts ليُختبر محليًا بلا Supabase.

export interface Storage {
  upload(path: string, bytes: Uint8Array): Promise<void>;
  remove(paths: string[]): Promise<void>;
  signedUrls(paths: string[], secs: number): Promise<Record<string, string>>;
}
export interface Deps {
  sql: any;                 // postgres.js
  storage: Storage;
  inviteCode: string;       // فارغ = التسجيل مغلق
  keepAlerts?: number;      // أقصى عدد إنذارات لكل موقع (الافتراضي 500)
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-cg-token, x-site-key, authorization, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const err = (msg: string, status = 400) => json({ error: msg }, status);

const enc = new TextEncoder();
async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function token(n = 32) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function safeEq(a: string, b: string) {
  const [x, y] = [await sha256(a), await sha256(b)];
  let r = 0;
  for (let i = 0; i < x.length; i++) r |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return r === 0;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,60}\.[^\s@]{2,20}$/;
const ip = (req: Request) => (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim().slice(0, 45);

async function tooMany(sql: any, key: string, mins: number, max: number, onlyFail = true) {
  const [r] = await sql`select count(*)::int as n from camera_guard.login_attempts
    where key = ${key} and created_at > now() - make_interval(mins => ${mins}::int) ${onlyFail ? sql`and not ok` : sql``}`;
  return r.n >= max;
}
const note = (sql: any, key: string, ok: boolean) =>
  sql`insert into camera_guard.login_attempts (key, ok) values (${key}, ${ok})`;

async function newSession(sql: any, uid: string) {
  const t = token();
  await sql`insert into camera_guard.sessions (token_hash, user_id, expires_at)
    values (${await sha256(t)}, ${uid}, now() + interval '30 days')`;
  return t;
}

async function userFrom(req: Request, sql: any): Promise<string | null> {
  const t = req.headers.get("x-cg-token") ?? "";
  if (t.length < 20 || t.length > 100) return null;
  const [r] = await sql`select user_id from camera_guard.sessions where token_hash = ${await sha256(t)} and expires_at > now()`;
  return r?.user_id ?? null;
}

export async function handle(req: Request, d: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return err("method not allowed", 405);
  if (Number(req.headers.get("content-length") ?? 0) > 2_500_000) return err("الطلب كبير جدًا", 413);
  try {
    if (req.headers.get("x-site-key")) return await siteRoute(req, d);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") return err("طلب غير صالح");
    return await userRoute(req, d, b);
  } catch (e) {
    console.error("cg-api error:", e);
    return err("خطأ في الخادم", 500);
  }
}

/* ---------- المستخدمون ---------- */
async function userRoute(req: Request, d: Deps, b: any): Promise<Response> {
  const { sql, storage } = d;
  const a = String(b.action ?? "");
  const addr = ip(req);

  if (a === "signup") {
    if (!d.inviteCode) return err("التسجيل مغلق", 403);
    if (await tooMany(sql, `signup:${addr}`, 60, 10, false)) return err("محاولات كثيرة، حاول لاحقًا", 429);
    await note(sql, `signup:${addr}`, false);
    const email = String(b.email ?? "").trim().toLowerCase();
    const pw = String(b.password ?? "");
    if (!EMAIL.test(email) || email.length > 120) return err("بريد إلكتروني غير صحيح");
    if (pw.length < 8 || pw.length > 72) return err("كلمة المرور من 8 إلى 72 حرفًا");
    if (!(await safeEq(String(b.invite ?? ""), d.inviteCode))) return err("رمز الدعوة غير صحيح", 403);
    const [u] = await sql`insert into camera_guard.users (email, pw_hash)
      values (${email}, extensions.crypt(${pw}, extensions.gen_salt('bf', 10)))
      on conflict (email) do nothing returning id`;
    if (!u) return err("هذا البريد مسجّل مسبقًا", 409);
    return json({ token: await newSession(sql, u.id) });
  }

  if (a === "login") {
    const email = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
    const pw = String(b.password ?? "").slice(0, 72);
    if (await tooMany(sql, `login:${email}`, 15, 8) || await tooMany(sql, `loginip:${addr}`, 15, 30)) {
      return err("محاولات كثيرة، حاول بعد قليل", 429);
    }
    const [u] = await sql`select id from camera_guard.users where email = ${email} and pw_hash = extensions.crypt(${pw}, pw_hash)`;
    await note(sql, `login:${email}`, !!u);
    await note(sql, `loginip:${addr}`, !!u);
    await sql`delete from camera_guard.login_attempts where created_at < now() - interval '1 day'`;
    if (!u) return err("البريد أو كلمة المرور غير صحيحة", 401);
    return json({ token: await newSession(sql, u.id) });
  }

  const uid = await userFrom(req, sql);
  if (!uid) return err("سجّل الدخول", 401);

  switch (a) {
    case "logout": {
      await sql`delete from camera_guard.sessions where token_hash = ${await sha256(req.headers.get("x-cg-token")!)}`;
      return json({ ok: true });
    }
    case "sites": {
      const rows = await sql`select s.id, s.name, s.created_at, s.last_seen, s.cameras,
        (select count(*)::int from camera_guard.alerts a where a.site_id = s.id) as alerts
        from camera_guard.sites s where s.user_id = ${uid} order by s.created_at`;
      return json({ sites: rows });
    }
    case "site_create": {
      const name = String(b.name ?? "").trim().slice(0, 60);
      if (!name) return err("اكتب اسم الموقع");
      const [c] = await sql`select count(*)::int as n from camera_guard.sites where user_id = ${uid}`;
      if (c.n >= 10) return err("بلغت الحد الأقصى من المواقع (10)", 403);
      const key = "cgk_" + token(32);               // يُعرض مرة واحدة فقط؛ نخزّن بصمته
      const [s] = await sql`insert into camera_guard.sites (user_id, name, ingest_key_hash)
        values (${uid}, ${name}, ${await sha256(key)}) returning id, name`;
      return json({ site: s, key });
    }
    case "site_delete": {
      if (!UUID.test(String(b.id))) return err("معرّف غير صالح");
      const imgs = await sql`select a.image_path from camera_guard.alerts a join camera_guard.sites s on s.id = a.site_id
        where s.id = ${b.id} and s.user_id = ${uid} and a.image_path is not null`;
      const r = await sql`delete from camera_guard.sites where id = ${b.id} and user_id = ${uid} returning id`;
      if (!r.length) return err("غير موجود", 404);
      await storage.remove(imgs.map((x: any) => x.image_path)).catch((e) => console.error("remove", e));
      return json({ ok: true });
    }
    case "alerts": {
      if (b.site_id != null && !UUID.test(String(b.site_id))) return err("معرّف غير صالح");
      const limit = Math.min(200, Math.max(1, Number(b.limit) || 100));
      const rows = await sql`select a.id, a.camera, a.label, a.image_path, a.created_at, s.id as site_id, s.name as site_name
        from camera_guard.alerts a join camera_guard.sites s on s.id = a.site_id
        where s.user_id = ${uid} ${b.site_id ? sql`and s.id = ${b.site_id}` : sql``}
        order by a.created_at desc limit ${limit}`;
      const [st] = await sql`select count(*)::int as total, (count(*) filter (where a.label = 'real'))::int as real,
        (count(*) filter (where a.label = 'false'))::int as "false"
        from camera_guard.alerts a join camera_guard.sites s on s.id = a.site_id where s.user_id = ${uid}`;
      const urls = await storage.signedUrls(rows.filter((r: any) => r.image_path).map((r: any) => r.image_path), 3600);
      return json({
        stats: st,
        items: rows.map((r: any) => ({
          id: r.id, camera: r.camera, label: r.label, created_at: r.created_at,
          site_id: r.site_id, site_name: r.site_name, image_url: r.image_path ? urls[r.image_path] ?? null : null,
        })),
      });
    }
    case "alert_label": {
      if (!UUID.test(String(b.id)) || !["real", "false"].includes(b.label)) return err("طلب غير صالح");
      const r = await sql`update camera_guard.alerts a set label = ${b.label} from camera_guard.sites s
        where a.id = ${b.id} and s.id = a.site_id and s.user_id = ${uid} returning a.id`;
      return r.length ? json({ ok: true }) : err("غير موجود", 404);
    }
    case "alert_delete": {
      if (!UUID.test(String(b.id))) return err("معرّف غير صالح");
      const r = await sql`delete from camera_guard.alerts a using camera_guard.sites s
        where a.id = ${b.id} and s.id = a.site_id and s.user_id = ${uid} returning a.image_path`;
      if (!r.length) return err("غير موجود", 404);
      if (r[0].image_path) await storage.remove([r[0].image_path]).catch((e) => console.error("remove", e));
      return json({ ok: true });
    }
    case "scan_start": {
      if (!UUID.test(String(b.site_id))) return err("معرّف غير صالح");
      const [s] = await sql`select id from camera_guard.sites where id = ${b.site_id} and user_id = ${uid}`;
      if (!s) return err("غير موجود", 404);
      await expire(sql, s.id);
      const [act] = await sql`select 1 as x from camera_guard.commands where site_id = ${s.id} and kind = 'scan' and status in ('pending','running')`;
      if (act) return err("البحث جارٍ بالفعل", 409);
      const ip = String(b.ip ?? "").trim();
      if (ip && !/^\d{1,3}(\.\d{1,3}){2,3}$/.test(ip)) return err("عنوان غير صالح");
      const payload: Record<string, string> = { user: String(b.user ?? "").slice(0, 64), pass: String(b.pass ?? "").slice(0, 64) };
      if (ip) payload.ip = ip;
      const [c] = await sql`insert into camera_guard.commands (site_id, kind, payload) values (${s.id}, 'scan', ${sql.json(payload)}) returning id`;
      return json({ id: c.id });
    }
    case "scan_status": {
      if (!UUID.test(String(b.site_id))) return err("معرّف غير صالح");
      const [s] = await sql`select id, last_seen, cameras from camera_guard.sites where id = ${b.site_id} and user_id = ${uid}`;
      if (!s) return err("غير موجود", 404);
      await expire(sql, s.id);
      const [c] = await sql`select id, status, result, created_at from camera_guard.commands where site_id = ${s.id} and kind = 'scan' order by created_at desc limit 1`;
      const online = !!s.last_seen && Date.now() - new Date(s.last_seen).getTime() < 90_000;
      return json({ agent_online: online, cameras: s.cameras, scan: c ?? null });
    }
    case "cam_add": {
      if (!UUID.test(String(b.site_id))) return err("معرّف غير صالح");
      const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
      const ip = String(b.ip ?? "");
      if (!ipv4.test(ip)) return err("عنوان غير صالح");
      const name = String(b.name ?? "").trim().slice(0, 60);
      if (!name) return err("اكتب اسم الكاميرا");
      const [s] = await sql`select id from camera_guard.sites where id = ${b.site_id} and user_id = ${uid}`;
      if (!s) return err("غير موجود", 404);
      await expire(sql, s.id);
      const [c] = await sql`insert into camera_guard.commands (site_id, kind, payload) values (${s.id}, 'add_camera', ${sql.json({ ip, name })}) returning id`;
      return json({ id: c.id });
    }
    case "cmd_status": {
      if (!UUID.test(String(b.id))) return err("معرّف غير صالح");
      const [c] = await sql`select c.id, c.status, c.result from camera_guard.commands c join camera_guard.sites s on s.id = c.site_id where c.id = ${b.id} and s.user_id = ${uid}`;
      return c ? json(c) : err("غير موجود", 404);
    }
    default:
      return err("إجراء غير معروف");
  }
}

// أوامر عالقة أكثر من 3 دقائق = الوكيل غير متصل؛ وحذف القديم جدًا.
async function expire(sql: any, siteId: string) {
  await sql`update camera_guard.commands set status = 'error', result = ${sql.json({ error: "الوكيل لا يستجيب" })}, updated_at = now(),
    payload = payload - 'user' - 'pass'
    where site_id = ${siteId} and status in ('pending','running') and created_at < now() - interval '3 minutes'`;
  await sql`delete from camera_guard.commands where site_id = ${siteId} and created_at < now() - interval '1 day'`;
}

const cleanCams = (v: any) => Array.isArray(v) ? v.slice(0, 50).map((c) => ({
  id: String(c?.id ?? "").slice(0, 20), name: String(c?.name ?? "").slice(0, 60),
  enabled: !!c?.enabled, status: String(c?.status ?? "").slice(0, 30), zones: !!c?.zones,
})) : null;

// نتيجة البحث: نمرّر حقولًا محددة فقط (لا روابط ولا كلمات سر).
function cleanResult(kind: string, r: any) {
  if (!r || typeof r !== "object") return {};
  if (kind === "scan") {
    const items = Array.isArray(r.found) ? r.found.slice(0, 64) : [];
    return {
      found: items.map((o: any) => ({
        ip: String(o?.ip ?? "").slice(0, 15), port: Number(o?.port) || 0,
        status: ["ready", "login", "badlogin", "unknown"].includes(o?.status) ? o.status : "unknown",
        name: String(o?.name ?? "").slice(0, 60), onvif: !!o?.onvif,
      })), ...(r.error ? { error: String(r.error).slice(0, 200) } : {}),
    };
  }
  return { ...(r.ok ? { ok: true } : {}), ...(r.error ? { error: String(r.error).slice(0, 200) } : {}), ...(r.name ? { name: String(r.name).slice(0, 60) } : {}) };
}

/* ---------- الوكيل المحلي في المجمّع (بمفتاح الموقع) ---------- */
async function siteRoute(req: Request, d: Deps): Promise<Response> {
  const { sql, storage } = d;
  const key = req.headers.get("x-site-key") ?? "";
  if (key.length < 20 || key.length > 100) return err("مفتاح غير صالح", 401);
  const [site] = await sql`select id from camera_guard.sites where ingest_key_hash = ${await sha256(key)}`;
  if (!site) return err("مفتاح غير صالح", 401);
  const ct = req.headers.get("content-type") ?? "";

  if (ct.includes("application/json")) {
    const b = await req.json().catch(() => null);
    const cams = cleanCams(b?.cameras);
    const touch = () => cams
      ? sql`update camera_guard.sites set last_seen = now(), cameras = ${sql.json(cams)} where id = ${site.id}`
      : sql`update camera_guard.sites set last_seen = now() where id = ${site.id}`;
    if (b?.action === "heartbeat") { await touch(); return json({ ok: true }); }
    if (b?.action === "poll") {
      await touch();
      const cmds = await sql`update camera_guard.commands set status = 'running', updated_at = now() where id in (
        select id from camera_guard.commands where site_id = ${site.id} and status = 'pending' order by created_at limit 5 for update skip locked)
        returning id, kind, payload`;
      if (cmds.length) await sql`update camera_guard.commands set payload = payload - 'user' - 'pass' where id in ${sql(cmds.map((c: any) => c.id))}`;
      const [a] = await sql`select count(*)::int as n from camera_guard.commands where site_id = ${site.id} and created_at > now() - interval '2 minutes'`;
      return json({ commands: cmds, interval: a.n ? 2 : 15 });
    }
    if (b?.action === "report") {
      if (!UUID.test(String(b.id)) || !["done", "error"].includes(b.status)) return err("طلب غير صالح");
      const [c] = await sql`select kind from camera_guard.commands where id = ${b.id} and site_id = ${site.id}`;
      if (!c) return err("غير موجود", 404);
      await sql`update camera_guard.commands set status = ${b.status}, result = ${sql.json(cleanResult(c.kind, b.result))}, updated_at = now() where id = ${b.id}`;
      return json({ ok: true });
    }
    return err("إجراء غير معروف");
  }

  const [r] = await sql`select count(*)::int as n from camera_guard.alerts where site_id = ${site.id} and created_at > now() - interval '1 minute'`;
  if (r.n >= 20) return err("إنذارات كثيرة، حاول بعد قليل", 429);
  const fd = await req.formData().catch(() => null);
  const camera = String(fd?.get("camera") ?? "").trim().slice(0, 60);
  const img = fd?.get("image");
  if (!fd || !camera || !(img instanceof File)) return err("camera و image مطلوبان");
  if (img.size > 1_500_000) return err("الصورة كبيرة", 413);
  const bytes = new Uint8Array(await img.arrayBuffer());
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return err("الصورة يجب أن تكون JPEG");

  const path = `${site.id}/${crypto.randomUUID()}.jpg`;
  await storage.upload(path, bytes);
  let id: string;
  try {
    [{ id }] = await sql`insert into camera_guard.alerts (site_id, camera, image_path) values (${site.id}, ${camera}, ${path}) returning id`;
  } catch (e) {
    await storage.remove([path]).catch(() => {});
    throw e;
  }
  await sql`update camera_guard.sites set last_seen = now() where id = ${site.id}`;
  const old = await sql`delete from camera_guard.alerts where id in (
    select id from camera_guard.alerts where site_id = ${site.id} order by created_at desc offset ${d.keepAlerts ?? 500}) returning image_path`;
  await storage.remove(old.map((x: any) => x.image_path).filter(Boolean)).catch((e) => console.error("prune", e));
  return json({ ok: true, id });
}
