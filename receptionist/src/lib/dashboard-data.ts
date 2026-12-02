import "server-only";
import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";

/**
 * Data helpers for the restaurant dashboard. ONLY call these after
 * requireRestaurantAccess(restaurantId) has passed.
 */

async function count(table: string, restaurantId: string, where: Record<string, string | boolean> = {}) {
  let q = supabaseAdmin().from(table).select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId);
  for (const [column, value] of Object.entries(where)) q = q.eq(column, value);
  const { count: n, error } = await q;
  if (error) {
    log.error("dashboard.count_failed", error, { table, restaurantId });
    return 0;
  }
  return n ?? 0;
}

/** Numbers shown as little blue badges on the tabs. */
export const getBadgeCounts = cache(async (restaurantId: string) => {
  const [reservations, orders, attention] = await Promise.all([
    count("reservations", restaurantId, { status: "new" }),
    count("orders", restaurantId, { status: "new" }),
    count("conversations", restaurantId, { needs_attention: true }),
  ]);
  return { reservations, orders, attention };
});

export async function getSetupCounts(restaurantId: string) {
  const [menu, faqs] = await Promise.all([
    count("menu_items", restaurantId),
    count("faqs", restaurantId),
  ]);
  return { menu, faqs };
}

export async function getConversationsLast7Days(restaurantId: string) {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { count: n, error } = await supabaseAdmin()
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .gte("created_at", since);
  if (error) {
    log.error("dashboard.count_7d_failed", error, { restaurantId });
    return 0;
  }
  return n ?? 0;
}

/** Throws a clear error if a dashboard query fails. */
export function must<T>(result: { data: T | null; error: unknown }, event: string, extra: Record<string, unknown>): T {
  if (result.error) {
    log.error(event, result.error, extra);
    throw new Error("Could not load data. Please refresh the page.");
  }
  return (result.data ?? []) as T;
}
