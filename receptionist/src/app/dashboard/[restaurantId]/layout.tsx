import { requireRestaurantAccess } from "@/lib/auth";
import { getBadgeCounts } from "@/lib/dashboard-data";
import { AppShell } from "@/components/app-shell";
import type { NavSection } from "@/components/sidebar-nav";
import { Badge } from "@/components/ui";
import { trialInfo } from "@/lib/format";

export default async function RestaurantLayout({ children, params }: LayoutProps<"/dashboard/[restaurantId]">) {
  const { restaurantId } = await params;
  const { user, restaurant } = await requireRestaurantAccess(restaurantId);
  const badges = await getBadgeCounts(restaurant.id);
  const trial = trialInfo(restaurant.status, restaurant.trial_ends_at);
  const base = `/dashboard/${restaurant.id}`;

  const sections: NavSection[] = [
    {
      items: [
        { href: base, label: "Overview", icon: "overview", exact: true },
        { href: `${base}/conversations`, label: "Conversations", icon: "conversations", badge: badges.attention },
        { href: `${base}/reservations`, label: "Reservations", icon: "reservations", badge: badges.reservations },
        { href: `${base}/orders`, label: "Orders", icon: "orders", badge: badges.orders },
      ],
    },
    {
      title: "AI knowledge",
      items: [
        { href: `${base}/menu`, label: "Menu", icon: "menu" },
        { href: `${base}/faqs`, label: "FAQs", icon: "faqs" },
        { href: `${base}/settings`, label: "Hours & settings", icon: "settings" },
      ],
    },
  ];
  if (user.isAdmin) {
    sections.push({
      title: "Admin",
      items: [
        { href: "/admin", label: "All restaurants", icon: "back", exact: true },
        { href: `/admin/restaurants/${restaurant.id}`, label: "Plan & owner", icon: "restaurants" },
      ],
    });
  }

  const context = (
    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3 py-2.5">
      <p className="truncate text-sm font-semibold text-zinc-900">{restaurant.name}</p>
      <div className="mt-1 flex items-center gap-2">
        <Badge tone={trial.tone} dot>
          {trial.label}
        </Badge>
        {restaurant.cuisine ? <span className="truncate text-xs text-zinc-500">{restaurant.cuisine}</span> : null}
      </div>
    </div>
  );

  return (
    <AppShell sections={sections} context={context} email={user.email} isAdmin={user.isAdmin}>
      {children}
    </AppShell>
  );
}
