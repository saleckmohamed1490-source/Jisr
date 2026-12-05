import Link from "next/link";
import { ChevronRight, DollarSign, Hourglass, MessagesSquare, Plus, Store } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";
import { trialInfo } from "@/lib/format";
import { PLANS, type Plan } from "@/lib/types";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export const metadata = { title: "Admin" };

type Row = {
  id: string;
  name: string;
  slug: string;
  cuisine: string | null;
  owner_email: string | null;
  plan: Plan;
  status: string;
  trial_ends_at: string | null;
  conversations: { count: number }[];
};

export default async function AdminHome() {
  const { data, error } = await supabaseAdmin()
    .from("restaurants")
    .select("id, name, slug, cuisine, owner_email, plan, status, trial_ends_at, conversations(count)")
    .order("created_at", { ascending: false });
  if (error) {
    log.error("admin.list_restaurants_failed", error);
    throw new Error("Could not load restaurants.");
  }
  const rows = (data ?? []) as Row[];

  const active = rows.filter((r) => r.status === "active");
  const mrr = active.reduce((sum, r) => sum + PLANS[r.plan].price, 0);
  const trials = rows.filter((r) => r.status === "trial").length;
  const totalConversations = rows.reduce((s, r) => s + (r.conversations[0]?.count ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Restaurants"
        subtitle="All your customers in one place."
        action={
          <ButtonLink href="/admin/restaurants/new">
            <Plus className="size-4" /> Add restaurant
          </ButtonLink>
        }
      />

      <div className="stagger mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Monthly revenue" value={`$${mrr.toLocaleString("en-US")}`} icon={DollarSign} tone="emerald" />
        <StatCard label="Paying restaurants" value={active.length} icon={Store} tone="indigo" />
        <StatCard label="In free trial" value={trials} icon={Hourglass} tone="amber" />
        <StatCard label="Conversations handled" value={totalConversations} icon={MessagesSquare} tone="violet" />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Store} title="No restaurants yet">
          Click “Add restaurant” to create your first customer.
        </EmptyState>
      ) : (
        <Card padded={false} className="overflow-hidden">
          <div className="hidden grid-cols-[1fr_140px_150px_170px_24px] gap-4 border-b border-zinc-100 bg-zinc-50/70 px-5 py-2.5 text-xs font-medium text-zinc-500 md:grid">
            <span>Restaurant</span>
            <span>Plan</span>
            <span>Conversations</span>
            <span>Status</span>
            <span />
          </div>
          <ul className="stagger divide-y divide-zinc-100 [--stagger:50ms] [--stagger-start:200ms]">
            {rows.map((r) => {
              const t = trialInfo(r.status, r.trial_ends_at);
              return (
                <li key={r.id}>
                  <Link
                    href={`/admin/restaurants/${r.id}`}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 transition-all duration-300 ease-[var(--ease-soft)] hover:bg-zinc-50 hover:pl-6 md:grid-cols-[1fr_140px_150px_170px_24px]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-zinc-100 to-zinc-200 font-semibold text-zinc-700">
                        {r.name[0]?.toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-900">{r.name}</p>
                        <p className="truncate text-xs text-zinc-500">{r.owner_email ?? "No owner yet"}</p>
                      </div>
                    </div>
                    <span className="hidden text-sm text-zinc-700 md:block">
                      {r.plan[0].toUpperCase() + r.plan.slice(1)}{" "}
                      <span className="text-zinc-400">· ${PLANS[r.plan].price}</span>
                    </span>
                    <span className="hidden text-sm tabular-nums text-zinc-700 md:block">{r.conversations[0]?.count ?? 0}</span>
                    <span>
                      <Badge tone={t.tone} dot>
                        {t.label}
                      </Badge>
                    </span>
                    <ChevronRight className="hidden size-4 text-zinc-400 md:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
