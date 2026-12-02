import { notFound } from "next/navigation";
import { Bot, Phone, Sparkles } from "lucide-react";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { Avatar, Badge, Card, ChannelChip, PageHeader } from "@/components/ui";
import { AttentionButton, INTENT_TONE, OrderCard, ReservationCard } from "@/components/records";
import { formatDateTime } from "@/lib/format";
import type { Conversation, Order, Reservation } from "@/lib/types";

export const metadata = { title: "Conversation" };

export default async function ConversationPage({
  params,
}: PageProps<"/dashboard/[restaurantId]/conversations/[conversationId]">) {
  const { restaurantId, conversationId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  if (!/^[0-9a-f-]{36}$/i.test(conversationId)) notFound();
  const db = supabaseAdmin();

  const [convRes, resRes, ordRes] = await Promise.all([
    db.from("conversations").select("*").eq("id", conversationId).eq("restaurant_id", restaurant.id).maybeSingle(),
    db.from("reservations").select("*").eq("conversation_id", conversationId).eq("restaurant_id", restaurant.id),
    db.from("orders").select("*").eq("conversation_id", conversationId).eq("restaurant_id", restaurant.id),
  ]);
  const c = must<Conversation | null>(convRes, "conversation.load_failed", { conversationId });
  if (!c) notFound();
  const reservations = must<Reservation[]>(resRes, "conversation.reservations_failed", { conversationId });
  const orders = must<Order[]>(ordRes, "conversation.orders_failed", { conversationId });

  return (
    <>
      <PageHeader
        back={{ href: `/dashboard/${restaurant.id}/conversations`, label: "All conversations" }}
        title={c.customer_name ?? "Unknown customer"}
        subtitle={formatDateTime(c.created_at, restaurant.timezone)}
        action={<AttentionButton c={c} />}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Transcript */}
        <Card padded={false} className="overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
            <h2 className="text-[15px] font-semibold">Transcript</h2>
            <ChannelChip channel={c.channel} />
          </div>
          {c.transcript.length === 0 ? (
            <p className="p-5 text-sm text-zinc-500">No transcript saved.</p>
          ) : (
            <ol className="space-y-4 bg-zinc-50/50 p-5">
              {c.transcript.map((line, i) =>
                line.role === "customer" ? (
                  <li key={i} className="flex justify-end gap-2.5">
                    <div className="max-w-[80%] rounded-2xl rounded-br-md bg-indigo-600 px-3.5 py-2.5 text-sm text-white shadow-sm">
                      {line.text}
                    </div>
                    <Avatar name={c.customer_name} size="sm" />
                  </li>
                ) : (
                  <li key={i} className="flex gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                      <Bot className="size-4" />
                    </span>
                    <div className="max-w-[80%] rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-800 shadow-xs">
                      {line.text}
                    </div>
                  </li>
                ),
              )}
            </ol>
          )}
        </Card>

        {/* Details */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="flex items-center gap-3">
              <Avatar name={c.customer_name} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{c.customer_name ?? "Unknown customer"}</p>
                {c.customer_phone ? (
                  <a
                    href={`tel:${c.customer_phone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:underline"
                  >
                    <Phone className="size-3.5" /> {c.customer_phone}
                  </a>
                ) : (
                  <p className="text-sm text-zinc-500">No phone number</p>
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <Badge tone={INTENT_TONE[c.intent]}>{c.intent}</Badge>
              {c.needs_attention ? (
                <Badge tone="yellow" dot>
                  Needs call-back
                </Badge>
              ) : null}
            </div>
            {c.summary ? (
              <div className="mt-4 rounded-xl bg-indigo-50/70 p-3.5">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  <Sparkles className="size-3.5" /> AI summary
                </p>
                <p className="text-sm text-zinc-800">{c.summary}</p>
              </div>
            ) : null}
          </Card>

          {reservations.map((r) => (
            <ReservationCard key={r.id} r={r} timeZone={restaurant.timezone} />
          ))}
          {orders.map((o) => (
            <OrderCard key={o.id} o={o} timeZone={restaurant.timezone} />
          ))}
        </div>
      </div>
    </>
  );
}
