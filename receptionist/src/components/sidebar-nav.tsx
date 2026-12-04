"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  CircleHelp,
  Clock,
  LayoutDashboard,
  MessagesSquare,
  Plus,
  ShoppingBag,
  Store,
  UtensilsCrossed,
} from "lucide-react";

const ICONS = {
  overview: LayoutDashboard,
  conversations: MessagesSquare,
  reservations: CalendarCheck,
  orders: ShoppingBag,
  menu: UtensilsCrossed,
  faqs: CircleHelp,
  settings: Clock,
  restaurants: Store,
  add: Plus,
  back: ArrowLeft,
} as const;

export type NavIcon = keyof typeof ICONS;
export type NavItem = { href: string; label: string; icon: NavIcon; badge?: number; exact?: boolean };
export type NavSection = { title?: string; items: NavItem[] };

function useActive() {
  const pathname = usePathname();
  return (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/"));
}

/** Vertical navigation for the desktop sidebar. */
export function SidebarNav({ sections }: { sections: NavSection[] }) {
  const isActive = useActive();
  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
      {sections.map((section, i) => (
        <div key={i}>
          {section.title ? (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{section.title}</p>
          ) : null}
          <ul className="stagger-left space-y-0.5 [--stagger:45ms]">
            {section.items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-300 ease-[var(--ease-soft)] hover:translate-x-0.5 ${
                      active ? "bg-indigo-50 text-indigo-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                    }`}
                  >
                    <Icon className={`size-[18px] transition-colors duration-300 ${active ? "text-indigo-600" : "text-zinc-400 group-hover:text-zinc-600"}`} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge ? (
                      <span className="rounded-full bg-indigo-600 px-1.5 py-px text-[11px] font-semibold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Horizontal scrolling pills for phones. */
export function MobileNav({ sections }: { sections: NavSection[] }) {
  const isActive = useActive();
  const items = sections.flatMap((s) => s.items);
  return (
    <nav className="no-scrollbar -mb-px flex gap-1 overflow-x-auto px-4 pb-3">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-300 active:scale-95 ${
              active ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200"
            }`}
          >
            <Icon className="size-4" />
            {item.label}
            {item.badge ? (
              <span className={`rounded-full px-1.5 text-[11px] font-semibold ${active ? "bg-white/20" : "bg-indigo-600 text-white"}`}>
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
