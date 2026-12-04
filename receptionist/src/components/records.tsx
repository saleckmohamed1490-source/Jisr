import Link from "next/link";
import { ArrowRight, Check, Flag, PackageCheck, Phone, ShoppingBag, StickyNote, Users, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Avatar, Badge, Card, ChannelChip, statusTone, type ButtonVariant, type Tone } from "@/components/ui";
import { dateParts, formatDateTime, formatMoney, timeAgo } from "@/lib/format";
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
  children,
  variant = "secondary",
}: {
  action: typeof setReservationStatus;
  restaurantId: string;
  id: string;
  status: string;
  children: React.ReactNode;
  variant?: ButtonVariant;
}) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="restaurant_id" value={restaurantId} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton variant={variant}>{children}</SubmitButton>
    </ActionForm>
  );
}

function PhoneLink({ phone }: { phone: string | null }) {
  if (!phone) return null;
  return (
    <a
      href={`tel:${phone.replace(/[^\d+]/g, "")}`}
      className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-indigo-600"
    >
      <Phone className="size-3.5" />
      {phone}
    </a>
  );
}

function ConversationLink({ restaurantId, id }: { restaurantId: string; id: string | null }) {
  if (!id) return null;
  return (
    <Link
      href={`/dashboard/${restaurantId}/conversations/${id}`}
      className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-indigo-600"
    >
      View conversation <ArrowRight className="size-3.5" />
    </Link>
  );
}

/* ------------------------------------------------------------ reservations */

export function ReservationCard({ r, timeZone }: { r: Reservation; timeZone: string }) {
  const d = dateParts(r.date_time, timeZone);
  return (
    <Card padded={false} className="lift lift-sm flex flex-col overflow-hidden">
      <div className="flex gap-4 p-5">
        <div className="flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-xl border border-zinc-200 text-center">
          <span className="w-full bg-indigo-600 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
            {d.month}
          </span>
          <span className="pt-1 text-xl font-semibold leading-none text-zinc-900">{d.day}</span>
          <span className="pb-1.5 text-[11px] text-zinc-500">{d.weekday}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-semibold text-zinc-900">{r.customer_name}</p>
            <Badge tone={statusTone(r.status)} dot>
              {r.status}
            </Badge>
          </div>
          <p className="mt-0.5 flex items-center gap-3 text-sm text-zinc-600">
            <span className="font-medium text-zinc-900">{d.time}</span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" /> {r.party_size} {r.party_size === 1 ? "guest" : "guests"}
            </span>
          </p>
          <div className="mt-1">
            <PhoneLink phone={r.customer_phone} />
          </div>
          {r.notes ? (
            <p className="mt-2 flex gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900">
              <StickyNote className="mt-0.5 size-3.5 shrink-0" />
              {r.notes}
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3">
        {r.status !== "confirmed" ? (
          <StatusButton action={setReservationStatus} restaurantId={r.restaurant_id} id={r.id} status="confirmed" variant="primary">
            <Check className="size-4" /> Confirm
          </StatusButton>
        ) : null}
        {r.status !== "cancelled" ? (
          <StatusButton action={setReservationStatus} restaurantId={r.restaurant_id} id={r.id} status="cancelled" variant="secondary">
            <X className="size-4" /> Cancel
          </StatusButton>
        ) : null}
        <ConversationLink restaurantId={r.restaurant_id} id={r.conversation_id} />
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ orders */

export function OrderCard({ o, timeZone }: { o: Order; timeZone: string }) {
  return (
    <Card padded={false} className="lift lift-sm flex flex-col overflow-hidden">
      <div className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
            <ShoppingBag className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="truncate font-semibold text-zinc-900">{o.customer_name}</p>
              <Badge tone={statusTone(o.status)} dot>
                {o.status}
              </Badge>
            </div>
            <p className="text-sm text-zinc-600">
              Pickup{" "}
              <span className="font-medium text-zinc-900">
                {o.pickup_time ? formatDateTime(o.pickup_time, timeZone) : "ASAP"}
              </span>
            </p>
            <PhoneLink phone={o.customer_phone} />
          </div>
        </div>

        <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 text-sm">
          {o.items.map((item, i) => (
            <li key={i} className="flex justify-between gap-3 px-3 py-2">
              <span className="text-zinc-700">
                <span className="mr-1.5 font-medium text-zinc-900">{item.quantity}×</span>
                {item.name}
                {item.notes ? <span className="text-zinc-500"> · {item.notes}</span> : null}
              </span>
              {item.unit_price !== undefined ? (
                <span className="tabular-nums text-zinc-600">{formatMoney(item.unit_price * item.quantity)}</span>
              ) : null}
            </li>
          ))}
          <li className="flex justify-between bg-zinc-50/80 px-3 py-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(o.total)}</span>
          </li>
        </ul>
        {o.notes ? (
          <p className="mt-3 flex gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900">
            <StickyNote className="mt-0.5 size-3.5 shrink-0" />
            {o.notes}
          </p>
        ) : null}
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3">
        {o.status === "new" ? (
          <StatusButton action={setOrderStatus} restaurantId={o.restaurant_id} id={o.id} status="confirmed" variant="primary">
            <Check className="size-4" /> Confirm
          </StatusButton>
        ) : null}
        {o.status === "confirmed" ? (
          <StatusButton action={setOrderStatus} restaurantId={o.restaurant_id} id={o.id} status="completed" variant="primary">
            <PackageCheck className="size-4" /> Picked up
          </StatusButton>
        ) : null}
        {o.status !== "cancelled" && o.status !== "completed" ? (
          <StatusButton action={setOrderStatus} restaurantId={o.restaurant_id} id={o.id} status="cancelled" variant="secondary">
            <X className="size-4" /> Cancel
          </StatusButton>
        ) : null}
        <ConversationLink restaurantId={o.restaurant_id} id={o.conversation_id} />
      </div>
    </Card>
  );
}

/* ----------------------------------------------------------- conversations */

export const INTENT_TONE: Record<string, Tone> = {
  reservation: "blue",
  order: "green",
  question: "gray",
  complaint: "red",
  other: "gray",
};

export function ConversationRow({ c, timeZone }: { c: Conversation; timeZone: string }) {
  return (
    <li>
      <Link
        href={`/dashboard/${c.restaurant_id}/conversations/${c.id}`}
        className="flex gap-3 px-5 py-4 transition-all duration-300 ease-[var(--ease-soft)] hover:bg-zinc-50 hover:pl-6"
      >
        <Avatar name={c.customer_name} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-medium text-zinc-900">{c.customer_name ?? "Unknown customer"}</p>
            {c.needs_attention ? (
              <Badge tone="yellow" dot>
                Call back
              </Badge>
            ) : null}
            <span className="ml-auto shrink-0 text-xs text-zinc-500">{timeAgo(c.created_at, timeZone)}</span>
          </div>
          <p className="mt-0.5 line-clamp-1 text-sm text-zinc-600">{c.summary ?? "No summary."}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <ChannelChip channel={c.channel} />
            <Badge tone={INTENT_TONE[c.intent]}>{c.intent}</Badge>
          </div>
        </div>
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
        {c.needs_attention ? (
          <>
            <Check className="size-4" /> Mark as handled
          </>
        ) : (
          <>
            <Flag className="size-4" /> Flag for call-back
          </>
        )}
      </SubmitButton>
    </ActionForm>
  );
}
