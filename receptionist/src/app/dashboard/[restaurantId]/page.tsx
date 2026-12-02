import Link from "next/link";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBadgeCounts, getSetupCounts, must } from "@/lib/dashboard-data";
import { Card, EmptyState } from "@/components/ui";
import { ConversationRow, ReservationCard } from "@/components/records";
import type { Conversation, Reservation } from "@/lib/types";

export const metadata = { title: "Overview" };

export default async function Overview({ params }: PageProps<"/dashboard/[restaurantId]">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const db = supabaseAdmin();
  const base = `/dashboard/${restaurant.id}`;

  const [badges, setup, upcomingRes, recentRes] = await Promise.all([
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
  const todo = checklist.filter((c) => !c.done);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Stat href={`${base}/reservations`} label="New reservations" value={badges.reservations} />
        <Stat href={`${base}/orders`} label="New orders" value={badges.orders} />
        <Stat href={`${base}/conversations?filter=attention`} label="Need a call-back" value={badges.attention} />
      </div>

      {todo.length > 0 ? (
        <Card className="border-amber-200 bg-amber-50">
          <h2 className="font-semibold">Finish setting up your AI receptionist</h2>
          <p className="mb-2 text-sm text-slate-600">The AI only knows what you put here.</p>
          <ul className="space-y-1 text-sm">
            {checklist.map((c) => (
              <li key={c.label}>
                {c.done ? "✅" : "⬜️"}{" "}
                <Link href={c.href} className="underline-offset-2 hover:underline">
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section>
        <h2 className="mb-3 font-semibold">Upcoming reservations</h2>
        {upcoming.length === 0 ? (
          <EmptyState>No upcoming reservations.</EmptyState>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {upcoming.map((r) => (
              <ReservationCard key={r.id} r={r} timeZone={restaurant.timezone} />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Latest conversations</h2>
          <Link href={`${base}/conversations`} className="text-sm text-slate-500 hover:text-slate-900">
            See all →
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState>No conversations yet. They will appear here as soon as the AI talks to a customer.</EmptyState>
        ) : (
          <Card className="overflow-hidden p-0 sm:p-0">
            <ul className="divide-y divide-slate-100">
              {recent.map((c) => (
                <ConversationRow key={c.id} c={c} timeZone={restaurant.timezone} />
              ))}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}

function Stat({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href}>
      <Card className="p-3 hover:border-slate-300 sm:p-4">
        <p className="text-xs text-slate-500">{label}</p>
        <p className={`mt-1 text-2xl font-semibold ${value > 0 ? "text-sky-700" : ""}`}>{value}</p>
      </Card>
    </Link>
  );
}
