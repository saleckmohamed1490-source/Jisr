import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { supabaseAuth } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { log } from "@/lib/logger";
import type { Restaurant } from "@/lib/types";

export type CurrentUser = { id: string; email: string; isAdmin: boolean };

export function isAdminEmail(email: string | null | undefined, adminEmails = env.adminEmails()) {
  return !!email && adminEmails.includes(email.trim().toLowerCase());
}

/** Who is logged in? (null if nobody). Cached for the duration of one request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await supabaseAuth();
  // getUser() asks Supabase to verify the session — safer than trusting the cookie.
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email) return null;
  const email = data.user.email.toLowerCase();
  return { id: data.user.id, email, isAdmin: isAdminEmail(email) };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/dashboard");
  return user;
}

/** Restaurants owned by this email (an owner can have more than one location). */
export const getOwnedRestaurants = cache(async (email: string): Promise<Restaurant[]> => {
  const { data, error } = await supabaseAdmin()
    .from("restaurants")
    .select("*")
    .ilike("owner_email", email)
    .order("name");
  if (error) {
    log.error("auth.owned_restaurants_failed", error, { email });
    throw new Error("Could not load your restaurants.");
  }
  return (data ?? []) as Restaurant[];
});

/**
 * The single gatekeeper for restaurant data: the admin can open any restaurant,
 * an owner only their own. Everyone else gets a 404 (we don't reveal it exists).
 */
export const requireRestaurantAccess = cache(
  async (restaurantId: string): Promise<{ user: CurrentUser; restaurant: Restaurant }> => {
    const user = await requireUser();
    if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) notFound();

    const { data, error } = await supabaseAdmin()
      .from("restaurants")
      .select("*")
      .eq("id", restaurantId)
      .maybeSingle();
    if (error) {
      log.error("auth.restaurant_lookup_failed", error, { restaurantId });
      throw new Error("Could not load this restaurant.");
    }
    const restaurant = data as Restaurant | null;
    if (!restaurant) notFound();

    const isOwner = restaurant.owner_email?.toLowerCase() === user.email;
    if (!user.isAdmin && !isOwner) {
      log.warn("auth.access_denied", { restaurantId, email: user.email });
      notFound();
    }
    return { user, restaurant };
  },
);
