"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getOwnedRestaurants, requireUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";
import { BUSINESS_TYPE_KEYS, BUSINESS_TYPES, parseItemLines } from "@/lib/business-types";
import { isValidTime } from "@/lib/hours";
import { isValidTimeZone, slugify } from "@/lib/validation";
import { WEEKDAYS, type ActionResult, type OpeningHours } from "@/lib/types";

const phoneRe = /^\+?[0-9 ()\-.]{7,20}$/;
const short = (n: number) => z.string().trim().max(n).default("");

const payloadSchema = z.object({
  business_type: z.enum(BUSINESS_TYPE_KEYS),
  name: z.string().trim().min(1, "Please enter your business name.").max(120),
  phone: short(30).refine((v) => v === "" || phoneRe.test(v), "Please enter a valid phone number, e.g. +1 713-555-0142."),
  address: short(300),
  timezone: z.string().refine(isValidTimeZone, "Unknown timezone."),
  languages: z.array(z.enum(["en", "es"])).min(1, "Pick at least one language."),
  category: short(100),
  notification_email: short(200).refine((v) => v === "" || z.email().safeParse(v).success, "Please enter a valid email."),
  always_open: z.boolean(),
  open: short(5),
  close: short(5),
  closed_days: z.array(z.enum(WEEKDAYS)).default([]),
  items_text: short(6000),
  faqs: z.record(z.string(), z.string().max(600)).default({}),
  insights: z
    .object({
      calls_per_day: short(40),
      how_heard: short(60),
      current_handling: short(60),
      priority: short(300),
    })
    .default({ calls_per_day: "", how_heard: "", current_handling: "", priority: "" }),
});

export async function createBusiness(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser();
  if ((await getOwnedRestaurants(user.email)).length > 0) redirect("/dashboard");

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("payload") ?? ""));
  } catch {
    return { ok: false, message: "Something went wrong. Please reload the page and try again." };
  }
  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const p = parsed.data;
  const cfg = BUSINESS_TYPES[p.business_type];

  // Opening hours
  let hours: OpeningHours;
  if (p.always_open) {
    hours = Object.fromEntries(WEEKDAYS.map((d) => [d, [{ open: "00:00", close: "00:00" }]]));
  } else {
    if (!isValidTime(p.open) || !isValidTime(p.close) || p.open === p.close) {
      return { ok: false, message: "Please enter a valid opening and closing time (or choose open 24 hours)." };
    }
    hours = Object.fromEntries(
      WEEKDAYS.map((d) => [d, p.closed_days.includes(d) ? [] : [{ open: p.open, close: p.close }]]),
    );
  }

  // Products / services typed in quick-add
  const { items, bad } = parseItemLines(p.items_text, cfg.catalog === "Menu" ? "Menu" : cfg.catalog);
  if (bad.length) {
    return {
      ok: false,
      message: `Could not read this line: “${bad[0]}”. Use the format “Name - price”, one per line (example: ${cfg.itemExample}).`,
    };
  }
  if (items.length > 200) return { ok: false, message: "Please add at most 200 items now; you can add more later." };

  const db = supabaseAdmin();
  const base = slugify(p.name) || "business";
  let created: { id: string } | null = null;
  for (let attempt = 0; attempt < 6 && !created; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await db
      .from("restaurants")
      .insert({
        name: p.name,
        slug,
        phone: p.phone || null,
        address: p.address || null,
        timezone: p.timezone,
        opening_hours: hours,
        always_open: p.always_open,
        cuisine: p.category || null,
        languages: p.languages,
        owner_email: user.email,
        notification_email: p.notification_email || user.email,
        notification_phone: p.phone || null,
        business_type: p.business_type,
        onboarding: p.insights,
        onboarded_at: new Date().toISOString(),
        plan: "pro", // trial includes chat so they can try everything
        status: "trial",
        trial_ends_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      })
      .select("id")
      .single<{ id: string }>();
    if (error?.code === "23505") continue; // slug taken, retry with a suffix
    if (error || !data) {
      log.error("onboarding.create_failed", error ?? new Error("no row"), { email: user.email });
      return { ok: false, message: "Could not save your business. Please try again." };
    }
    created = data;
  }
  if (!created) return { ok: false, message: "Could not pick a unique web address. Please try a slightly different name." };

  const faqRows = cfg.faqs
    .map((t, i) => ({ restaurant_id: created!.id, question: t.question, answer: (p.faqs[t.key] ?? "").trim(), sort_order: i + 1 }))
    .filter((f) => f.answer.length > 0);
  if (faqRows.length) {
    const { error } = await db.from("faqs").insert(faqRows);
    if (error) log.error("onboarding.faqs_failed", error, { restaurantId: created.id });
  }
  if (items.length) {
    const { error } = await db
      .from("menu_items")
      .insert(items.map((it, i) => ({ ...it, restaurant_id: created!.id, sort_order: i + 1 })));
    if (error) log.error("onboarding.items_failed", error, { restaurantId: created.id });
  }

  log.info("onboarding.completed", { restaurantId: created.id, type: p.business_type, items: items.length, faqs: faqRows.length });
  redirect(`/dashboard/${created.id}?welcome=1`);
}
