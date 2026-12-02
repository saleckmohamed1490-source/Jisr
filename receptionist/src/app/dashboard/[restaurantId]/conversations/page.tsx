import { MessagesSquare } from "lucide-react";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { Card, EmptyState, PageHeader } from "@/components/ui";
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
      <PageHeader title="Conversations" subtitle="Every call, chat and DM your AI receptionist handled." />
      <FilterTabs base={`/dashboard/${restaurant.id}/conversations`} current={filter} options={FILTERS} />
      {rows.length === 0 ? (
        <EmptyState icon={MessagesSquare} title="Nothing here yet">
          Conversations will show up here as soon as customers call or write.
        </EmptyState>
      ) : (
        <Card padded={false} className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {rows.map((c) => (
              <ConversationRow key={c.id} c={c} timeZone={restaurant.timezone} />
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
