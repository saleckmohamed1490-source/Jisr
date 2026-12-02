import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, Card, statusTone } from "@/components/ui";
import { CHANNEL_LABELS, formatDateTime, formatMoney } from "@/lib/format";
import type { Conversation, Order, Reservation } from "@/lib/types";
import {
  setConversationAttention,
  setOrderStatus,
  setReservationStatus,
} from "@/app/dashboard/[restaurantId]/actions";

function StatusButton({
  action,
  restaurantId,
  id,
  status,
  label,
  variant = "secondary",
}: {
  action: typeof setReservationStatus;
  restaurantId: string;
  id: string;
  status: string;
  label: string;
  variant?: "primary" | "secondary" | "danger";
}) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="restaurant_id" value={restaurantId} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton variant={variant}>{label}</SubmitButton>
    </ActionForm>
  );
}

function Phone({ phone }: { phone: string | null }) {
  if (!phone) return null;
  return (
    <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="text-sky-700 hover:underline">
      {phone}
    </a>
  );
}

export function ReservationCard({ r, timeZone }: { r: Reservation; timeZone: string }) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">
            {r.customer_name} · {r.party_size} {r.party_size === 1 ? "person" : "people"}
          </p>
          <p className="text-sm text-slate-700">{formatDateTime(r.date_time, timeZone)}</p>
          <p className="text-sm">
            <Phone phone={r.customer_phone} />
          </p>
          {r.notes ? <p className="mt-1 text-sm text-slate-500">“{r.notes}”</p> : null}
        </div>
        <Badge tone={statusTone(r.status)}>{r.status}</Badge>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {r.status !== "confirmed" ? (
          <StatusButton action={setReservationStatus} restaurantId={r.restaurant_id} id={r.id} status="confirmed" label="Confirm" variant="primary" />
        ) : null}
        {r.status !== "cancelled" ? (
          <StatusButton action={setReservationStatus} restaurantId={r.restaurant_id} id={r.id} status="cancelled" label="Cancel" variant="danger" />
        ) : null}
        {r.conversation_id ? (
          <Link
            href={`/dashboard/${r.restaurant_id}/conversations/${r.conversation_id}`}
            className="self-center px-2 text-sm text-slate-500 hover:text-slate-900"
          >
            View conversation →
          </Link>
        ) : null}
      </div>
    </Card>
  );
}

export function OrderCard({ o, timeZone }: { o: Order; timeZone: string }) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{o.customer_name}</p>
          <p className="text-sm text-slate-700">
            Pickup: {o.pickup_time ? formatDateTime(o.pickup_time, timeZone) : "as soon as possible"}
          </p>
          <p className="text-sm">
            <Phone phone={o.customer_phone} />
          </p>
        </div>
        <Badge tone={statusTone(o.status)}>{o.status}</Badge>
      </div>
      <ul className="mt-3 space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
        {o.items.map((item, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>
              {item.quantity} × {item.name}
              {item.notes ? <span className="text-slate-500"> ({item.notes})</span> : null}
            </span>
            {item.unit_price !== undefined ? <span>{formatMoney(item.unit_price * item.quantity)}</span> : null}
          </li>
        ))}
        <li className="flex justify-between border-t border-slate-200 pt-1 font-medium">
          <span>Total</span>
          <span>{formatMoney(o.total)}</span>
        </li>
      </ul>
      {o.notes ? <p className="mt-2 text-sm text-slate-500">“{o.notes}”</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {o.status === "new" ? (
          <StatusButton action={setOrderStatus} restaurantId={o.restaurant_id} id={o.id} status="confirmed" label="Confirm" variant="primary" />
        ) : null}
        {o.status === "confirmed" ? (
          <StatusButton action={setOrderStatus} restaurantId={o.restaurant_id} id={o.id} status="completed" label="Picked up" variant="primary" />
        ) : null}
        {o.status !== "cancelled" && o.status !== "completed" ? (
          <StatusButton action={setOrderStatus} restaurantId={o.restaurant_id} id={o.id} status="cancelled" label="Cancel" variant="danger" />
        ) : null}
        {o.conversation_id ? (
          <Link
            href={`/dashboard/${o.restaurant_id}/conversations/${o.conversation_id}`}
            className="self-center px-2 text-sm text-slate-500 hover:text-slate-900"
          >
            View conversation →
          </Link>
        ) : null}
      </div>
    </Card>
  );
}

const INTENT_TONE = {
  reservation: "blue",
  order: "green",
  question: "gray",
  complaint: "red",
  other: "gray",
} as const;

export function ConversationRow({ c, timeZone }: { c: Conversation; timeZone: string }) {
  return (
    <li>
      <Link
        href={`/dashboard/${c.restaurant_id}/conversations/${c.id}`}
        className="block px-4 py-3 hover:bg-slate-50"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone="gray">{CHANNEL_LABELS[c.channel] ?? c.channel}</Badge>
          <Badge tone={INTENT_TONE[c.intent]}>{c.intent}</Badge>
          {c.needs_attention ? <Badge tone="yellow">needs call-back</Badge> : null}
          <span className="ml-auto text-slate-500">{formatDateTime(c.created_at, timeZone)}</span>
        </div>
        <p className="mt-1.5 text-sm font-medium text-slate-900">
          {c.customer_name ?? "Unknown customer"}
          {c.customer_phone ? <span className="font-normal text-slate-500"> · {c.customer_phone}</span> : null}
        </p>
        <p className="line-clamp-2 text-sm text-slate-600">{c.summary ?? "No summary."}</p>
      </Link>
    </li>
  );
}

export function AttentionButton({ c }: { c: Conversation }) {
  return (
    <ActionForm action={setConversationAttention}>
      <input type="hidden" name="restaurant_id" value={c.restaurant_id} />
      <input type="hidden" name="id" value={c.id} />
      <input type="hidden" name="needs_attention" value={String(!c.needs_attention)} />
      <SubmitButton variant={c.needs_attention ? "primary" : "secondary"}>
        {c.needs_attention ? "Mark as handled" : "Flag for call-back"}
      </SubmitButton>
    </ActionForm>
  );
}
