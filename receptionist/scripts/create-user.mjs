// Creates a login (or resets its password if it already exists).
// Usage:  npm run create-user -- you@example.com "a-strong-password"   (add --reset to change an existing password)
// Reads SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const allowReset = args.includes("--reset");
const [email, password] = args.filter((a) => a !== "--reset");
if (!email || !password || password.length < 8) {
  console.error('Usage: npm run create-user -- you@example.com "password-of-8+-characters"');
  process.exit(1);
}
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });
const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (!error) {
  console.log(`✅ Created login for ${email}`);
  process.exit(0);
}

// Already exists? Only reset the password if --reset was given
// (the database may be shared with another app whose users must not be touched).
if (!allowReset) {
  console.error(`❌ ${email} already has an account. To change its password, run again with --reset at the end.`);
  process.exit(1);
}
const { data: list, error: listErr } = await db.auth.admin.listUsers({ perPage: 1000 });
const user = list?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
if (listErr || !user) {
  console.error("❌ Could not create user:", error.message);
  process.exit(1);
}
const { error: updErr } = await db.auth.admin.updateUserById(user.id, { password });
if (updErr) {
  console.error("❌ Could not reset password:", updErr.message);
  process.exit(1);
}
console.log(`✅ ${email} already existed — password reset.`);
