"use server";

import { redirect } from "next/navigation";
import { supabaseAuth } from "@/lib/supabase/server";
import { log } from "@/lib/logger";
import type { ActionResult } from "@/lib/types";

/** Only allow redirecting to our own pages after login. */
function safeNext(next: string): string {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function login(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { ok: false, message: "Please enter your email and password." };

  if (!process.env.SUPABASE_SECRET_KEY?.trim()) {
    log.error("setup.missing_secret_key", new Error("SUPABASE_SECRET_KEY is not set"));
    return {
      ok: false,
      message: "Setup not finished: the server key (SUPABASE_SECRET_KEY) is missing in Vercel. Add it, then redeploy.",
    };
  }

  const supabase = await supabaseAuth();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    log.warn("auth.login_failed", { email, reason: error.message });
    return { ok: false, message: "Wrong email or password." };
  }
  redirect(safeNext(String(form.get("next") ?? "")));
}

export async function logout() {
  const supabase = await supabaseAuth();
  await supabase.auth.signOut();
  redirect("/login");
}
