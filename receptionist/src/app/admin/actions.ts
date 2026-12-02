"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminEmail, requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";
import { defaultOpeningHours } from "@/lib/hours";
import { zonedLocalToIso } from "@/lib/format";
import {
  firstError,
  restaurantAdminSchema,
  restaurantFormToObject,
  slugify,
} from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

function parseAdminForm(form: FormData) {
  const raw = restaurantFormToObject(form);
  if (!raw.slug.trim()) raw.slug = slugify(raw.name);
  const parsed = restaurantAdminSchema.safeParse(raw);
  if (!parsed.success) return { error: firstError(parsed.error) } as const;

  const { trial_ends_at, ...rest } = parsed.data;
  return {
    values: {
      ...rest,
      // A trial ends at 11:59 PM on that day in the restaurant's timezone.
      trial_ends_at: trial_ends_at ? zonedLocalToIso(`${trial_ends_at}T23:59`, rest.timezone) : null,
    },
  } as const;
}

function friendlyDbError(error: { code?: string; message: string }): string {
  if (error.code === "23505") return "That slug is already used by another restaurant. Pick a different one.";
  return "Could not save. Please try again (details are in the server logs).";
}

export async function createRestaurant(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = parseAdminForm(form);
  if ("error" in parsed) return { ok: false, message: parsed.error! };

  const values = { ...parsed.values };
  if (values.status === "trial" && !values.trial_ends_at) {
    values.trial_ends_at = new Date(Date.now() + 7 * 86_400_000).toISOString(); // 7-day free trial
  }
  const { data, error } = await supabaseAdmin()
    .from("restaurants")
    .insert({ ...values, opening_hours: defaultOpeningHours() })
    .select("id")
    .single();
  if (error) {
    log.error("admin.create_restaurant_failed", error);
    return { ok: false, message: friendlyDbError(error) };
  }
  log.info("admin.restaurant_created", { restaurantId: data.id });
  revalidatePath("/admin");
  redirect(`/admin/restaurants/${data.id}?created=1`);
}

export async function updateRestaurant(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = parseAdminForm(form);
  if ("error" in parsed) return { ok: false, message: parsed.error! };

  const { error } = await supabaseAdmin().from("restaurants").update(parsed.values).eq("id", id);
  if (error) {
    log.error("admin.update_restaurant_failed", error, { restaurantId: id });
    return { ok: false, message: friendlyDbError(error) };
  }
  revalidatePath("/admin", "layout");
  revalidatePath(`/dashboard/${id}`, "layout");
  return { ok: true, message: "Saved." };
}

export async function deleteRestaurant(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const confirmName = String(form.get("confirm_name") ?? "").trim();

  const db = supabaseAdmin();
  const { data } = await db.from("restaurants").select("name").eq("id", id).maybeSingle();
  if (!data) return { ok: false, message: "Restaurant not found." };
  if (confirmName !== data.name) {
    return { ok: false, message: `Type the exact name “${data.name}” to confirm.` };
  }
  const { error } = await db.from("restaurants").delete().eq("id", id);
  if (error) {
    log.error("admin.delete_restaurant_failed", error, { restaurantId: id });
    return { ok: false, message: "Could not delete. Check the server logs." };
  }
  log.info("admin.restaurant_deleted", { restaurantId: id });
  revalidatePath("/admin");
  redirect("/admin");
}

/** Readable temporary password, e.g. "kite-4821-RIVER". */
function tempPassword(): string {
  const words = ["table", "grill", "river", "maple", "pepper", "olive", "lemon", "cedar", "basil", "honey"];
  const w = () => words[randomInt(words.length)];
  return `${w()}-${randomInt(1000, 9999)}-${w().toUpperCase()}`;
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const db = supabaseAdmin();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((u) => u.email?.toLowerCase() === email);
    if (match) return match.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/**
 * Creates the owner's login (or resets their password if it already exists)
 * and links the email to the restaurant. Shows the temporary password ONCE.
 */
export async function createOwnerLogin(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email." };

  const db = supabaseAdmin();
  const password = tempPassword();
  try {
    const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    let action: "created" | "reset" | "linked" = "created";
    if (error) {
      const userId = await findUserIdByEmail(email);
      if (!userId) throw error;

      // This database is shared with another app (Jisr). Only reset the password
      // of people who are ALREADY restaurant owners — never of someone who only
      // has an account in the other app.
      const { count, error: ownErr } = await db
        .from("restaurants")
        .select("id", { count: "exact", head: true })
        .ilike("owner_email", email);
      if (ownErr) throw ownErr;

      if ((count ?? 0) > 0 || isAdminEmail(email)) {
        const { error: updErr } = await db.auth.admin.updateUserById(userId, { password });
        if (updErr) throw updErr;
        action = "reset";
      } else {
        action = "linked";
      }
    }
    const { error: linkErr } = await db.from("restaurants").update({ owner_email: email }).eq("id", id);
    if (linkErr) throw linkErr;

    log.info("admin.owner_login", { restaurantId: id, action });
    revalidatePath(`/admin/restaurants/${id}`);
    if (action === "linked") {
      return {
        ok: true,
        message: `${email} already has an account (from another app). It is now linked to this restaurant — the owner logs in with their EXISTING password. Their password was not changed.`,
      };
    }
    return {
      ok: true,
      message: `Login ${action}. Email: ${email} — Temporary password: ${password}  (copy it now and send it to the owner; it won't be shown again)`,
    };
  } catch (err) {
    log.error("admin.owner_login_failed", err, { restaurantId: id });
    return { ok: false, message: "Could not create the login. Check the server logs." };
  }
}
