import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { Card, EmptyState } from "@/components/ui";
import { ConversationRow } from "@/components/records";
import { FilterTabs, pickFilter } from "@/components/filter-tabs";
import type { Conversation } from "@/lib/types";

export const metadata = { title: "Conversations" };

const FILTERS = [
  ["all", "All"],
  ["attention", "Needs call-back"],
  ["phone", "Phone"],
  ["web_chat", "Website chat"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
] as const;

export default async function ConversationsPage({ params, searchParams }: PageProps<"/dashboard/[restaurantId]/conversations">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const filter = pickFilter(
    (await searchParams).filter,
    ["all", "attention", "phone", "web_chat", "instagram", "facebook"],
    "all",
  );

  let q = supabaseAdmin().from("conversations").select("*").eq("restaurant_id", restaurant.id);
  if (filter === "attention") q = q.eq("needs_attention", true);
  else if (filter !== "all") q = q.eq("channel", filter);

  const rows = must<Conversation[]>(
    await q.order("created_at", { ascending: false }).limit(200),
    "conversations.list_failed",
    { restaurantId },
  );

  return (
    <>
      <FilterTabs base={`/dashboard/${restaurant.id}/conversations`} current={filter} options={FILTERS} />
      {rows.length === 0 ? (
        <EmptyState>No conversations here yet.</EmptyState>
      ) : (
        <Card className="overflow-hidden p-0 sm:p-0">
          <ul className="divide-y divide-slate-100">
            {rows.map((c) => (
              <ConversationRow key={c.id} c={c} timeZone={restaurant.timezone} />
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
