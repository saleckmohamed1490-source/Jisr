"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseAuth } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/ai/rate-limit";
import { log } from "@/lib/logger";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email.")),
  password: z.string().min(8, "Password must be at least 8 characters.").max(72),
});

export async function signup(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  if (!process.env.SUPABASE_SECRET_KEY?.trim()) {
    return { ok: false, message: "Setup not finished: the server key (SUPABASE_SECRET_KEY) is missing." };
  }
  if (form.get("terms") !== "on") return { ok: false, message: "Please accept the Terms and Privacy Policy." };

  const parsed = schema.safeParse({ email: form.get("email") ?? "", password: form.get("password") ?? "" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { email, password } = parsed.data;

  // Stop bots from creating hundreds of accounts from one address.
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (!rateLimit(`signup:${ip}`, 5, 60 * 60_000)) {
    return { ok: false, message: "Too many sign-ups from this network. Please try again later." };
  }

  const { error } = await supabaseAdmin().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    const exists = /already|registered|exists/i.test(error.message);
    if (!exists) log.error("signup.create_failed", error, { email });
    return {
      ok: false,
      message: exists ? "An account with this email already exists. Please log in instead." : "Could not create your account. Please try again.",
    };
  }

  const supabase = await supabaseAuth();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    log.error("signup.signin_failed", signInError, { email });
    return { ok: false, message: "Account created. Please log in." };
  }
  log.info("signup.created", {});
  redirect("/onboarding");
}
