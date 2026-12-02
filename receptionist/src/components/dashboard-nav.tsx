"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["", "Overview"],
  ["/conversations", "Conversations"],
  ["/reservations", "Reservations"],
  ["/orders", "Orders"],
  ["/menu", "Menu"],
  ["/faqs", "FAQs"],
  ["/settings", "Hours & settings"],
] as const;

/** Tabs that scroll sideways on phones. */
export function DashboardNav({ restaurantId, badges }: { restaurantId: string; badges: Record<string, number> }) {
  const pathname = usePathname();
  const base = `/dashboard/${restaurantId}`;

  return (
    <nav className="-mx-4 mb-6 overflow-x-auto border-b border-slate-200 px-4">
      <ul className="flex min-w-max gap-1">
        {TABS.map(([path, label]) => {
          const href = base + path;
          const active = path === "" ? pathname === base : pathname.startsWith(href);
          const count = badges[path];
          return (
            <li key={path}>
              <Link
                href={href}
                className={`flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium ${
                  active ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {label}
                {count ? (
                  <span className="rounded-full bg-sky-600 px-1.5 text-xs font-semibold text-white">{count}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
