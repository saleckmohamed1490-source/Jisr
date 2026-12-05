import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { log } from "@/lib/logger";
import { formatMoney, formatDateTime, zonedLocalToIso } from "@/lib/format";
import { formatRanges } from "@/lib/hours";
import { WEEKDAYS, type MenuItem, type OrderItem, type Restaurant } from "@/lib/types";
import { isOpenAt } from "@/lib/ai/time";
import { businessTypeOf } from "@/lib/business-types";

/**
 * The actions the AI is allowed to take. The AI only ASKS for them; this file
 * checks everything again (hours, menu, prices, phone) before touching the
 * database, so a confused or tricked AI cannot save bad data.
 */

export type ToolContext = {
  db: SupabaseClient;
  restaurant: Restaurant;
  conversationId: string;
  now: () => Date;
};

/** What a tool gives back to the AI. `ok:false` messages tell it how to fix the request. */
export type ToolResult = { ok: boolean; message: string; [key: string]: unknown };

export const MAX_ONLINE_PARTY = 20;

// ---------------------------------------------------------------- definitions
// OpenAI-compatible function format (works with OpenRouter, Claude, Ergo, ...).
export const TOOL_DEFINITIONS = [
  {
    type: "function" as const,
    function: {
      name: "create_reservation",
      description:
        "Save a table reservation. Call ONLY after the customer confirmed name, phone number, party size, date and time.",
      parameters: {
        type: "object",
        properties: {
          customer_name: { type: "string" },
          customer_phone: { type: "string", description: "Phone number with area code" },
          party_size: { type: "integer", minimum: 1 },
          date_time: {
            type: "string",
            description: "Local restaurant time, format YYYY-MM-DDTHH:MM (24h), e.g. 2026-12-05T19:00",
          },
          notes: { type: "string", description: "Allergies, birthday, seating wishes (optional)" },
        },
        required: ["customer_name", "customer_phone", "party_size", "date_time"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "create_order",
      description:
        "Save a PICKUP order. Call ONLY after the customer confirmed the items, name, phone and pickup time. Use item names exactly as on the menu.",
      parameters: {
        type: "object",
        properties: {
          customer_name: { type: "string" },
          customer_phone: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string", description: "Exact menu item name" },
                quantity: { type: "integer", minimum: 1 },
                notes: { type: "string", description: "e.g. no onions" },
              },
              required: ["name", "quantity"],
            },
          },
          pickup_time: {
            type: "string",
            description: "Local restaurant time, format YYYY-MM-DDTHH:MM (24h). Omit for 'as soon as possible'.",
          },
          notes: { type: "string" },
        },
        required: ["customer_name", "customer_phone", "items"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "request_callback",
      description:
        "Ask a human at the restaurant to call the customer back. Use for complaints, large groups, private events, or anything you cannot answer or do.",
      parameters: {
        type: "object",
        properties: {
          customer_name: { type: "string" },
          customer_phone: { type: "string" },
          reason: { type: "string", description: "One short sentence for the staff" },
        },
        required: ["reason"],
      },
    },
  },
];

// ---------------------------------------------------------------- validation
const phoneSchema = z
  .string()
  .trim()
  .refine((p) => p.replace(/\D/g, "").length >= 7 && p.replace(/\D/g, "").length <= 15, {
    message: "That phone number does not look valid.",
  });

const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Use the format YYYY-MM-DDTHH:MM.");

const reservationArgs = z.object({
  customer_name: z.string().trim().min(1).max(100),
  customer_phone: phoneSchema,
  party_size: z.number().int().min(1),
  date_time: localDateTime,
  notes: z.string().trim().max(500).optional(),
});

const orderArgs = z.object({
  customer_name: z.string().trim().min(1).max(100),
  customer_phone: phoneSchema,
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(50),
        notes: z.string().trim().max(200).optional(),
      }),
    )
    .min(1)
    .max(30),
  pickup_time: localDateTime.optional(),
  notes: z.string().trim().max(500).optional(),
});

const callbackArgs = z.object({
  customer_name: z.string().trim().max(100).optional(),
  customer_phone: phoneSchema.optional(),
  reason: z.string().trim().min(1).max(500),
});

function firstError(err: z.ZodError): string {
  const issue = err.issues[0];
  return `${issue.path.join(".") || "request"}: ${issue.message}`;
}

/** Local "YYYY-MM-DDTHH:MM" -> UTC Date, or null if it is not a real date. */
function parseLocal(local: string, timeZone: string): Date | null {
  const d = new Date(zonedLocalToIso(local, timeZone));
  return Number.isNaN(d.getTime()) ? null : d;
}

function hoursSummary(r: Restaurant): string {
  return WEEKDAYS.map((d) => `${d}: ${formatRanges(r.opening_hours?.[d])}`).join("; ");
}

// ------------------------------------------------------------------ executors
async function createReservation(ctx: ToolContext, raw: unknown): Promise<ToolResult> {
  const parsed = reservationArgs.safeParse(raw);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const a = parsed.data;
  const { restaurant } = ctx;

  if (a.party_size > MAX_ONLINE_PARTY) {
    return {
      ok: false,
      message: `Groups larger than ${MAX_ONLINE_PARTY} need a person. Use request_callback instead.`,
    };
  }
  const when = parseLocal(a.date_time, restaurant.timezone);
  if (!when) return { ok: false, message: "That date/time is not valid." };
  if (when.getTime() < ctx.now().getTime()) {
    return { ok: false, message: "That time is in the past. Ask the customer for a future date and time." };
  }
  if (!isOpenAt(restaurant.opening_hours ?? {}, when, restaurant.timezone)) {
    return {
      ok: false,
      message: `The restaurant is closed at that time. Opening hours: ${hoursSummary(restaurant)}. Offer another time.`,
    };
  }

  const iso = when.toISOString();
  // Same conversation sending the same booking twice -> do not double book.
  const { data: dup } = await ctx.db
    .from("reservations")
    .select("id")
    .eq("restaurant_id", restaurant.id)
    .eq("conversation_id", ctx.conversationId)
    .eq("date_time", iso)
    .neq("status", "cancelled")
    .limit(1);
  if (dup && dup.length > 0) {
    return { ok: true, message: "This reservation was already saved. Do not save it again.", already_saved: true };
  }

  const { error } = await ctx.db.from("reservations").insert({
    restaurant_id: restaurant.id,
    conversation_id: ctx.conversationId,
    customer_name: a.customer_name,
    customer_phone: a.customer_phone,
    party_size: a.party_size,
    date_time: iso,
    notes: a.notes ?? null,
  });
  if (error) {
    log.error("ai.tool.reservation_failed", error, { restaurantId: restaurant.id });
    return { ok: false, message: "Could not save the reservation right now. Offer a callback from staff." };
  }
  await ctx.db
    .from("conversations")
    .update({ intent: "reservation", customer_name: a.customer_name, customer_phone: a.customer_phone })
    .eq("id", ctx.conversationId);
  return {
    ok: true,
    message: `Reservation saved for ${a.party_size} on ${formatDateTime(iso, restaurant.timezone)}. The restaurant will confirm it.`,
  };
}

/** Case-insensitive, ignores extra spaces. */
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

async function createOrder(ctx: ToolContext, raw: unknown): Promise<ToolResult> {
  const parsed = orderArgs.safeParse(raw);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const a = parsed.data;
  const { restaurant } = ctx;

  const { data: menu, error: menuError } = await ctx.db
    .from("menu_items")
    .select("name, price, is_available")
    .eq("restaurant_id", restaurant.id);
  if (menuError) {
    log.error("ai.tool.order_menu_failed", menuError, { restaurantId: restaurant.id });
    return { ok: false, message: "Could not check the menu right now. Offer a callback from staff." };
  }
  const byName = new Map((menu as Pick<MenuItem, "name" | "price" | "is_available">[]).map((m) => [norm(m.name), m]));

  const problems: string[] = [];
  const items: OrderItem[] = [];
  let total = 0;
  for (const it of a.items) {
    const m = byName.get(norm(it.name));
    if (!m) {
      problems.push(`"${it.name}" is not on the menu`);
      continue;
    }
    if (!m.is_available) {
      problems.push(`"${m.name}" is sold out today`);
      continue;
    }
    const price = Number(m.price); // price comes from OUR database, never from the AI
    total += price * it.quantity;
    items.push({ name: m.name, quantity: it.quantity, unit_price: price, ...(it.notes ? { notes: it.notes } : {}) });
  }
  if (problems.length) {
    return { ok: false, message: `${problems.join("; ")}. Tell the customer and suggest alternatives from the menu.` };
  }
  total = Math.round(total * 100) / 100;

  let pickupIso: string | null = null;
  if (a.pickup_time) {
    const when = parseLocal(a.pickup_time, restaurant.timezone);
    if (!when) return { ok: false, message: "That pickup time is not valid." };
    if (when.getTime() < ctx.now().getTime()) {
      return { ok: false, message: "That pickup time is in the past. Ask for a later time." };
    }
    if (!isOpenAt(restaurant.opening_hours ?? {}, when, restaurant.timezone)) {
      return {
        ok: false,
        message: `The restaurant is closed at that time. Opening hours: ${hoursSummary(restaurant)}. Offer another time.`,
      };
    }
    pickupIso = when.toISOString();
  }

  const { data: dup } = await ctx.db
    .from("orders")
    .select("id")
    .eq("restaurant_id", restaurant.id)
    .eq("conversation_id", ctx.conversationId)
    .eq("total", total)
    .neq("status", "cancelled")
    .limit(1);
  if (dup && dup.length > 0) {
    return { ok: true, message: "This order was already saved. Do not save it again.", already_saved: true };
  }

  const { error } = await ctx.db.from("orders").insert({
    restaurant_id: restaurant.id,
    conversation_id: ctx.conversationId,
    customer_name: a.customer_name,
    customer_phone: a.customer_phone,
    items,
    total,
    pickup_time: pickupIso,
    notes: a.notes ?? null,
  });
  if (error) {
    log.error("ai.tool.order_failed", error, { restaurantId: restaurant.id });
    return { ok: false, message: "Could not save the order right now. Offer a callback from staff." };
  }
  await ctx.db
    .from("conversations")
    .update({ intent: "order", customer_name: a.customer_name, customer_phone: a.customer_phone })
    .eq("id", ctx.conversationId);
  return {
    ok: true,
    total,
    message: `Order saved. Total ${formatMoney(total)}, pay at pickup${
      pickupIso ? ` at ${formatDateTime(pickupIso, restaurant.timezone)}` : ""
    }. The restaurant will confirm it.`,
  };
}

async function requestCallback(ctx: ToolContext, raw: unknown): Promise<ToolResult> {
  const parsed = callbackArgs.safeParse(raw);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const a = parsed.data;

  const update: Record<string, unknown> = { needs_attention: true, summary: a.reason };
  if (a.customer_name) update.customer_name = a.customer_name;
  if (a.customer_phone) update.customer_phone = a.customer_phone;
  const { error } = await ctx.db
    .from("conversations")
    .update(update)
    .eq("id", ctx.conversationId)
    .eq("restaurant_id", ctx.restaurant.id);
  if (error) {
    log.error("ai.tool.callback_failed", error, { restaurantId: ctx.restaurant.id });
    return { ok: false, message: "Could not flag this for staff. Give the customer the restaurant phone number." };
  }
  return { ok: true, message: "Staff will call the customer back." };
}

/** Runs a tool by name. Never throws: failures go back to the AI as ok:false. */
/** The tools this kind of business may use (a salon takes appointments but no pickup orders). */
export function toolsFor(restaurant: Pick<Restaurant, "business_type">): typeof TOOL_DEFINITIONS {
  const cfg = businessTypeOf(restaurant.business_type);
  return TOOL_DEFINITIONS.filter((t) => {
    if (t.function.name === "create_reservation") return cfg.takesBookings;
    if (t.function.name === "create_order") return cfg.takesOrders;
    return true;
  });
}

export async function runTool(ctx: ToolContext, name: string, rawArgs: unknown): Promise<ToolResult> {
  try {
    // Server-side enforcement: never trust the AI to only call the tools it was shown.
    if (!toolsFor(ctx.restaurant).some((t) => t.function.name === name) && name !== "get_current_time") {
      return { ok: false, message: "This business does not take that kind of request here. Offer a callback from staff instead." };
    }
    switch (name) {
      case "create_reservation":
        return await createReservation(ctx, rawArgs);
      case "create_order":
        return await createOrder(ctx, rawArgs);
      case "request_callback":
        return await requestCallback(ctx, rawArgs);
      default:
        return { ok: false, message: `Unknown tool "${name}".` };
    }
  } catch (err) {
    log.error("ai.tool.crashed", err, { tool: name, restaurantId: ctx.restaurant.id });
    return { ok: false, message: "Something went wrong. Offer a callback from staff." };
  }
}
