import Link from "next/link";
import { requireRestaurantAccess } from "@/lib/auth";
import { getBadgeCounts } from "@/lib/dashboard-data";
import { AppHeader } from "@/components/app-header";
import { DashboardNav } from "@/components/dashboard-nav";
import { Badge } from "@/components/ui";
import { trialInfo } from "@/lib/format";

export default async function RestaurantLayout({ children, params }: LayoutProps<"/dashboard/[restaurantId]">) {
  const { restaurantId } = await params;
  const { user, restaurant } = await requireRestaurantAccess(restaurantId);
  const badges = await getBadgeCounts(restaurant.id);
  const trial = trialInfo(restaurant.status, restaurant.trial_ends_at);

  return (
    <>
      <AppHeader email={user.email} isAdmin={user.isAdmin} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {user.isAdmin ? (
          <Link href={`/admin/restaurants/${restaurant.id}`} className="mb-2 inline-block text-xs text-slate-500 hover:text-slate-900">
            ← Admin: edit plan, owner &amp; status
          </Link>
        ) : null}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold sm:text-2xl">{restaurant.name}</h1>
          <Badge tone={trial.tone}>{trial.label}</Badge>
        </div>
        <DashboardNav
          restaurantId={restaurant.id}
          badges={{
            "/reservations": badges.reservations,
            "/orders": badges.orders,
            "/conversations": badges.attention,
          }}
        />
        {children}
      </main>
    </>
  );
}
