import { z } from "zod";
import { RESTAURANT_STATUSES } from "@/lib/types";

/** Empty form fields become null instead of "". */
const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.email("Please enter a valid email.").nullable())
  .optional()
  .transform((v) => v ?? null);

const optionalPhone = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z
      .string()
      .regex(/^\+?[0-9 ()\-.]{7,20}$/, "Please enter a valid phone number, e.g. +1 713-555-0142.")
      .nullable(),
  )
  .optional()
  .transform((v) => v ?? null);

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Fields the restaurant OWNER may edit. */
export const restaurantSettingsSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(120),
  phone: optionalPhone,
  address: optionalText(300),
  timezone: z.string().trim().refine(isValidTimeZone, "Unknown timezone."),
  cuisine: optionalText(100),
  languages: z.array(z.enum(["en", "es"])).min(1, "Pick at least one language."),
  notification_email: optionalEmail,
  notification_phone: optionalPhone,
});

/** Everything the ADMIN may edit (settings + business fields). */
export const restaurantAdminSchema = restaurantSettingsSchema.extend({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: only lowercase letters, numbers and dashes, e.g. salecks-grill."),
  owner_email: optionalEmail,
  plan: z.enum(["starter", "pro", "business"]),
  status: z.enum(RESTAURANT_STATUSES),
  trial_ends_at: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.iso.date("Trial end must be a date.").nullable())
    .optional()
    .transform((v) => v ?? null),
});

export const menuItemSchema = z.object({
  category: z.string().trim().min(1, "Category is required.").max(60),
  name: z.string().trim().min(1, "Name is required.").max(120),
  description: optionalText(500),
  price: z.coerce
    .number({ error: "Price must be a number." })
    .min(0, "Price can't be negative.")
    .max(10000)
    .transform((n) => Math.round(n * 100) / 100),
  is_available: z.boolean(),
  dietary_tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).max(10),
});

export const faqSchema = z.object({
  question: z.string().trim().min(3, "Question is required.").max(300),
  answer: z.string().trim().min(1, "Answer is required.").max(2000),
});

/** "vegan, Gluten-Free ,," -> ["vegan","gluten-free"] */
export function parseTags(raw: string): string[] {
  return [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

/** Turn zod errors into one friendly sentence. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}

/** Read a plain object from FormData for the restaurant forms. */
export function restaurantFormToObject(form: FormData) {
  const get = (k: string) => String(form.get(k) ?? "");
  return {
    name: get("name"),
    slug: get("slug"),
    phone: get("phone"),
    address: get("address"),
    timezone: get("timezone"),
    cuisine: get("cuisine"),
    languages: form.getAll("languages").map(String),
    owner_email: get("owner_email"),
    notification_email: get("notification_email"),
    notification_phone: get("notification_phone"),
    plan: get("plan"),
    status: get("status"),
    trial_ends_at: get("trial_ends_at"),
  };
}
