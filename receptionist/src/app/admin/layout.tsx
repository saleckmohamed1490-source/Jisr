import { requireAdmin } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdmin();
  return (
    <AppShell
      email={user.email}
      isAdmin
      sections={[
        {
          title: "Admin",
          items: [
            { href: "/admin", label: "Restaurants", icon: "restaurants", exact: true },
            { href: "/admin/restaurants/new", label: "Add restaurant", icon: "add" },
          ],
        },
      ]}
    >
      {children}
    </AppShell>
  );
}
