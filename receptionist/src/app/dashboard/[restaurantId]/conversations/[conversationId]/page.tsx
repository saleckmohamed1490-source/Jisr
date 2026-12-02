import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { Badge, Card } from "@/components/ui";
import { AttentionButton, OrderCard, ReservationCard } from "@/components/records";
import { CHANNEL_LABELS, formatDateTime } from "@/lib/format";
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
    <div className="space-y-4">
      <Link href={`/dashboard/${restaurant.id}/conversations`} className="text-sm text-slate-500 hover:text-slate-900">
        ← All conversations
      </Link>

      <Card>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone="gray">{CHANNEL_LABELS[c.channel] ?? c.channel}</Badge>
          <Badge tone="blue">{c.intent}</Badge>
          {c.needs_attention ? <Badge tone="yellow">needs call-back</Badge> : null}
          <span className="ml-auto text-slate-500">{formatDateTime(c.created_at, restaurant.timezone)}</span>
        </div>
        <h2 className="mt-2 text-lg font-semibold">{c.customer_name ?? "Unknown customer"}</h2>
        {c.customer_phone ? (
          <a href={`tel:${c.customer_phone.replace(/[^\d+]/g, "")}`} className="text-sm text-sky-700 hover:underline">
            {c.customer_phone}
          </a>
        ) : null}
        {c.summary ? <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">{c.summary}</p> : null}
        <div className="mt-3">
          <AttentionButton c={c} />
        </div>
      </Card>

      {reservations.map((r) => (
        <ReservationCard key={r.id} r={r} timeZone={restaurant.timezone} />
      ))}
      {orders.map((o) => (
        <OrderCard key={o.id} o={o} timeZone={restaurant.timezone} />
      ))}

      <Card>
        <h3 className="mb-3 font-semibold">Transcript</h3>
        {c.transcript.length === 0 ? (
          <p className="text-sm text-slate-500">No transcript saved.</p>
        ) : (
          <ol className="space-y-2">
            {c.transcript.map((line, i) => (
              <li key={i} className={`flex ${line.role === "customer" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                    line.role === "customer" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"
                  }`}
                >
                  <span className="mb-0.5 block text-[10px] uppercase opacity-60">
                    {line.role === "customer" ? "Customer" : "AI receptionist"}
                  </span>
                  {line.text}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
