import { ShoppingBag } from "lucide-react";
import { requireRestaurantAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { must } from "@/lib/dashboard-data";
import { EmptyState, PageHeader } from "@/components/ui";
import { OrderCard } from "@/components/records";
import { FilterTabs, pickFilter } from "@/components/filter-tabs";
import type { Order } from "@/lib/types";

export const metadata = { title: "Orders" };

const FILTERS = [
  ["open", "Open"],
  ["completed", "Picked up"],
  ["cancelled", "Cancelled"],
  ["all", "All"],
] as const;

export default async function OrdersPage({ params, searchParams }: PageProps<"/dashboard/[restaurantId]/orders">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const filter = pickFilter((await searchParams).filter, ["open", "completed", "cancelled", "all"], "open");

  let q = supabaseAdmin().from("orders").select("*").eq("restaurant_id", restaurant.id);
  if (filter === "open") q = q.in("status", ["new", "confirmed"]);
  else if (filter !== "all") q = q.eq("status", filter);
  q = q.order("created_at", { ascending: false });

  const rows = must<Order[]>(await q.limit(200), "orders.list_failed", { restaurantId });

  return (
    <>
      <PageHeader title="Orders" subtitle="Pickup orders taken by phone, chat and DMs." />
      <FilterTabs base={`/dashboard/${restaurant.id}/orders`} current={filter} options={FILTERS} />
      {rows.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders here" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((o) => (
            <OrderCard key={o.id} o={o} timeZone={restaurant.timezone} />
          ))}
        </div>
      )}
    </>
  );
}
