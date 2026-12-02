import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/ui";
import { MobileNav, SidebarNav, type NavSection } from "@/components/sidebar-nav";

/**
 * The frame around every logged-in page:
 * - desktop: fixed sidebar on the left
 * - phone: top bar + scrolling tab pills
 */
export function AppShell({
  sections,
  context,
  email,
  isAdmin,
  children,
}: {
  sections: NavSection[];
  context?: ReactNode; // e.g. the restaurant name card
  email: string;
  isAdmin: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-zinc-200/80 bg-white lg:flex">
        <div className="flex h-16 items-center px-5">
          <Logo href={isAdmin ? "/admin" : "/dashboard"} />
        </div>
        {context ? <div className="px-3">{context}</div> : null}
        <SidebarNav sections={sections} />
        <div className="border-t border-zinc-200/80 p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <Avatar name={email} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-zinc-900">{email}</p>
              <p className="text-xs text-zinc-500">{isAdmin ? "Administrator" : "Restaurant owner"}</p>
            </div>
            <form action={logout}>
              <button
                title="Log out"
                aria-label="Log out"
                className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900"
              >
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo href={isAdmin ? "/admin" : "/dashboard"} />
          <form action={logout}>
            <button className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-100">
              <LogOut className="size-4" /> Log out
            </button>
          </form>
        </div>
        {context ? <div className="px-4 pb-3">{context}</div> : null}
        <MobileNav sections={sections} />
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
    </div>
  );
}
