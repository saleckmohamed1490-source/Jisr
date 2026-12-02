"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseAuth } from "@/lib/supabase/server";
import { log } from "@/lib/logger";
import { parseHoursForm } from "@/lib/hours";
import {
  faqSchema,
  firstError,
  menuItemSchema,
  parseTags,
  restaurantFormToObject,
  restaurantSettingsSchema,
} from "@/lib/validation";
import { ORDER_STATUSES, RESERVATION_STATUSES, type ActionResult } from "@/lib/types";

const SAVE_FAILED: ActionResult = { ok: false, message: "Could not save. Please try again." };

/** Every action starts here: who is this, and may they touch this restaurant? */
async function access(form: FormData) {
  const restaurantId = String(form.get("restaurant_id") ?? "");
  const { restaurant, user } = await requireRestaurantAccess(restaurantId);
  return { restaurantId: restaurant.id, user };
}

function refresh(restaurantId: string) {
  revalidatePath(`/dashboard/${restaurantId}`, "layout");
}

// ---------------------------------------------------------------- settings

export async function updateSettings(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const parsed = restaurantSettingsSchema.safeParse(restaurantFormToObject(form));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { error } = await supabaseAdmin().from("restaurants").update(parsed.data).eq("id", restaurantId);
  if (error) {
    log.error("dashboard.update_settings_failed", error, { restaurantId });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: "Saved." };
}

export async function updateHours(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const parsed = parseHoursForm(form);
  if (!parsed.ok) return { ok: false, message: parsed.errors.join(" ") };

  const { error } = await supabaseAdmin()
    .from("restaurants")
    .update({ opening_hours: parsed.hours })
    .eq("id", restaurantId);
  if (error) {
    log.error("dashboard.update_hours_failed", error, { restaurantId });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: "Opening hours saved." };
}

export async function changePassword(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  await access(form);
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 8) return { ok: false, message: "Use at least 8 characters." };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match." };

  const supabase = await supabaseAuth();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    log.error("dashboard.change_password_failed", error);
    return { ok: false, message: error.message };
  }
  return { ok: true, message: "Password changed." };
}

// ---------------------------------------------------------------- menu

export async function saveMenuItem(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const parsed = menuItemSchema.safeParse({
    category: String(form.get("category") ?? ""),
    name: String(form.get("name") ?? ""),
    description: String(form.get("description") ?? ""),
    price: String(form.get("price") ?? ""),
    is_available: form.get("is_available") === "on",
    dietary_tags: parseTags(String(form.get("dietary_tags") ?? "")),
  });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const db = supabaseAdmin().from("menu_items");
  const { error } = id
    ? await db.update(parsed.data).eq("id", id).eq("restaurant_id", restaurantId)
    : await db.insert({ ...parsed.data, restaurant_id: restaurantId });
  if (error) {
    log.error("dashboard.save_menu_item_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: id ? "Item updated." : `Added “${parsed.data.name}”.` };
}

export async function toggleMenuItem(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const available = form.get("available") === "true";
  const { error } = await supabaseAdmin()
    .from("menu_items")
    .update({ is_available: available })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) {
    log.error("dashboard.toggle_menu_item_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: available ? "Available again." : "Marked sold out." };
}

export async function deleteMenuItem(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const { error } = await supabaseAdmin()
    .from("menu_items")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) {
    log.error("dashboard.delete_menu_item_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: "Item removed." };
}

// ---------------------------------------------------------------- FAQs

export async function saveFaq(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const parsed = faqSchema.safeParse({
    question: String(form.get("question") ?? ""),
    answer: String(form.get("answer") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const db = supabaseAdmin().from("faqs");
  const { error } = id
    ? await db.update(parsed.data).eq("id", id).eq("restaurant_id", restaurantId)
    : await db.insert({ ...parsed.data, restaurant_id: restaurantId });
  if (error) {
    log.error("dashboard.save_faq_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: id ? "FAQ updated." : "FAQ added." };
}

export async function deleteFaq(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const { error } = await supabaseAdmin().from("faqs").delete().eq("id", id).eq("restaurant_id", restaurantId);
  if (error) {
    log.error("dashboard.delete_faq_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: "FAQ removed." };
}

// ---------------------------------------------------------------- reservations / orders / conversations

export async function setReservationStatus(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!(RESERVATION_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Unknown status." };

  const { error } = await supabaseAdmin()
    .from("reservations")
    .update({ status })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) {
    log.error("dashboard.reservation_status_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: `Reservation ${status}.` };
}

export async function setOrderStatus(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Unknown status." };

  const { error } = await supabaseAdmin()
    .from("orders")
    .update({ status })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) {
    log.error("dashboard.order_status_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: `Order ${status}.` };
}

export async function setConversationAttention(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { restaurantId } = await access(form);
  const id = String(form.get("id") ?? "");
  const needsAttention = form.get("needs_attention") === "true";
  const { error } = await supabaseAdmin()
    .from("conversations")
    .update({ needs_attention: needsAttention })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  if (error) {
    log.error("dashboard.conversation_attention_failed", error, { restaurantId, id });
    return SAVE_FAILED;
  }
  refresh(restaurantId);
  return { ok: true, message: needsAttention ? "Flagged for follow-up." : "Marked as handled." };
}
