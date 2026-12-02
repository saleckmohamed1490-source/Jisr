import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { EmptyState } from "@/components/ui";
import { ReservationCard } from "@/components/records";
import { FilterTabs, pickFilter } from "@/components/filter-tabs";
import type { Reservation } from "@/lib/types";

export const metadata = { title: "Reservations" };

const FILTERS = [
  ["upcoming", "Upcoming"],
  ["new", "New (to confirm)"],
  ["past", "Past"],
  ["all", "All"],
] as const;

export default async function ReservationsPage({ params, searchParams }: PageProps<"/dashboard/[restaurantId]/reservations">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const filter = pickFilter((await searchParams).filter, ["upcoming", "new", "past", "all"], "upcoming");

  const now = new Date().toISOString();
  let q = supabaseAdmin().from("reservations").select("*").eq("restaurant_id", restaurant.id);
  if (filter === "upcoming") q = q.gte("date_time", now).neq("status", "cancelled").order("date_time");
  else if (filter === "new") q = q.eq("status", "new").order("date_time");
  else if (filter === "past") q = q.lt("date_time", now).order("date_time", { ascending: false });
  else q = q.order("date_time", { ascending: false });

  const rows = must<Reservation[]>(await q.limit(200), "reservations.list_failed", { restaurantId });

  return (
    <>
      <FilterTabs base={`/dashboard/${restaurant.id}/reservations`} current={filter} options={FILTERS} />
      {rows.length === 0 ? (
        <EmptyState>No reservations here.</EmptyState>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <ReservationCard key={r.id} r={r} timeZone={restaurant.timezone} />
          ))}
        </div>
      )}
    </>
  );
}
