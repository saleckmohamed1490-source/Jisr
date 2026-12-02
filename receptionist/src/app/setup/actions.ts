"use server";

import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { log } from "@/lib/logger";
import type { ActionResult } from "@/lib/types";

/** True only if SETUP_TOKEN is set and matches (constant-time compare). */
export async function setupTokenValid(token: string): Promise<boolean> {
  const expected = process.env.SETUP_TOKEN ?? "";
  if (expected.length < 24 || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

/** One-time: creates the admin's login. Refuses if the account already exists. */
export async function createAdminAccount(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const token = String(form.get("token") ?? "");
  if (!(await setupTokenValid(token))) return { ok: false, message: "This setup link is not valid." };

  const email = env.adminEmails()[0];
  if (!email) return { ok: false, message: "ADMIN_EMAILS is not set." };
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { ok: false, message: "Use at least 8 characters." };
  if (password !== String(form.get("confirm") ?? "")) return { ok: false, message: "The two passwords don't match." };

  const { error } = await supabaseAdmin().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    log.warn("setup.create_admin_failed", { reason: error.message });
    return { ok: false, message: "An account with this email already exists — just log in. (Nothing was changed.)" };
  }
  log.info("setup.admin_created", { email });
  return { ok: true, message: `Done! Your admin login (${email}) is ready. Go to /login.` };
}
