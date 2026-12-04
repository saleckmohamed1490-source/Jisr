import Link from "next/link";
import { ArrowRight, CalendarCheck, CircleCheck, Circle, MessagesSquare, PhoneCall, ShoppingBag, Sparkles } from "lucide-react";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBadgeCounts, getConversationsLast7Days, getSetupCounts, must } from "@/lib/dashboard-data";
import { Card, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { ConversationRow, ReservationCard } from "@/components/records";
import type { Conversation, Reservation } from "@/lib/types";

export const metadata = { title: "Overview" };

export default async function Overview({ params }: PageProps<"/dashboard/[restaurantId]">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const db = supabaseAdmin();
  const base = `/dashboard/${restaurant.id}`;

  const [badges, setup, upcomingRes, recentRes, weekCount] = await Promise.all([
    getBadgeCounts(restaurant.id),
    getSetupCounts(restaurant.id),
    db
      .from("reservations")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .neq("status", "cancelled")
      .gte("date_time", new Date().toISOString())
      .order("date_time")
      .limit(3),
    db
      .from("conversations")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("created_at", { ascending: false })
      .limit(5),
    getConversationsLast7Days(restaurant.id),
  ]);
  const upcoming = must<Reservation[]>(upcomingRes, "overview.upcoming_failed", { restaurantId });
  const recent = must<Conversation[]>(recentRes, "overview.recent_failed", { restaurantId });

  const hasHours = Object.keys(restaurant.opening_hours ?? {}).length > 0;
  const checklist = [
    { done: hasHours, label: "Set your opening hours", href: `${base}/settings` },
    { done: setup.menu >= 5, label: `Add your menu (${setup.menu} items so far)`, href: `${base}/menu` },
    { done: setup.faqs >= 3, label: `Add common questions (${setup.faqs} so far)`, href: `${base}/faqs` },
    {
      done: !!(restaurant.notification_email || restaurant.notification_phone),
      label: "Choose where summaries are sent",
      href: `${base}/settings`,
    },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <>
      <PageHeader title="Overview" subtitle={`What your AI receptionist handled for ${restaurant.name}.`} />

      <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Conversations (7 days)" value={weekCount} icon={MessagesSquare} tone="indigo" href={`${base}/conversations`} />
        <StatCard label="New reservations" value={badges.reservations} icon={CalendarCheck} tone="violet" href={`${base}/reservations?filter=new`} hint="Waiting for you to confirm" />
        <StatCard label="New orders" value={badges.orders} icon={ShoppingBag} tone="emerald" href={`${base}/orders`} />
        <StatCard label="Need a call-back" value={badges.attention} icon={PhoneCall} tone="amber" href={`${base}/conversations?filter=attention`} />
      </div>

      {doneCount < checklist.length ? (
        <Card className="mt-6 border-indigo-200/70 bg-gradient-to-br from-indigo-50/80 to-white">
          <CardHeader
            icon={Sparkles}
            title="Finish setting up your AI receptionist"
            description={`${doneCount} of ${checklist.length} done — the AI only knows what you put here.`}
          />
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-indigo-100">
            <div className="h-full rounded-full bg-indigo-600" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white">
                  {c.done ? <CircleCheck className="size-4 text-emerald-600" /> : <Circle className="size-4 text-zinc-300" />}
                  <span className={c.done ? "text-zinc-500 line-through" : "text-zinc-800"}>{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="mt-8 grid gap-6 xl:grid-cols-5">
        <section className="xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Latest conversations</h2>
            <Link href={`${base}/conversations`} className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500">
              See all <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState icon={MessagesSquare} title="No conversations yet">
              They will appear here as soon as the AI talks to a customer.
            </EmptyState>
          ) : (
            <Card padded={false} className="overflow-hidden">
              <ul className="divide-y divide-zinc-100">
                {recent.map((c) => (
                  <ConversationRow key={c.id} c={c} timeZone={restaurant.timezone} />
                ))}
              </ul>
            </Card>
          )}
        </section>

        <section className="xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Upcoming reservations</h2>
            <Link href={`${base}/reservations`} className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-500">
              See all <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarCheck} title="No upcoming reservations" />
          ) : (
            <div className="space-y-3">
              {upcoming.map((r) => (
                <ReservationCard key={r.id} r={r} timeZone={restaurant.timezone} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
