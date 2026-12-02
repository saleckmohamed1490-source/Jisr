import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";
import { trialInfo } from "@/lib/format";
import { PLANS, type Plan } from "@/lib/types";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Admin" };

type Row = {
  id: string;
  name: string;
  slug: string;
  owner_email: string | null;
  plan: Plan;
  status: string;
  trial_ends_at: string | null;
  conversations: { count: number }[];
};

export default async function AdminHome() {
  const { data, error } = await supabaseAdmin()
    .from("restaurants")
    .select("id, name, slug, owner_email, plan, status, trial_ends_at, conversations(count)")
    .order("created_at", { ascending: false });
  if (error) {
    log.error("admin.list_restaurants_failed", error);
    throw new Error("Could not load restaurants.");
  }
  const rows = (data ?? []) as Row[];

  const active = rows.filter((r) => r.status === "active");
  const mrr = active.reduce((sum, r) => sum + PLANS[r.plan].price, 0);
  const trials = rows.filter((r) => r.status === "trial").length;

  return (
    <>
      <PageHeader
        title="Restaurants"
        subtitle="All your customers in one place."
        action={
          <Link
            href="/admin/restaurants/new"
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            + Add restaurant
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Paying" value={active.length} />
        <Stat label="In trial" value={trials} />
        <Stat label="Monthly revenue" value={`$${mrr.toLocaleString("en-US")}`} />
      </div>

      {rows.length === 0 ? (
        <EmptyState>No restaurants yet. Click “Add restaurant” to create your first one.</EmptyState>
      ) : (
        <Card className="overflow-hidden p-0 sm:p-0">
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => {
              const t = trialInfo(r.status, r.trial_ends_at);
              return (
                <li key={r.id}>
                  <Link
                    href={`/admin/restaurants/${r.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{r.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {r.owner_email ?? "no owner yet"} · /{r.slug}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500">{r.conversations[0]?.count ?? 0} conversations</span>
                      <Badge tone="gray">{r.plan === "pro" ? "Pro $400" : "Starter $250"}</Badge>
                      <Badge tone={t.tone}>{t.label}</Badge>
                    </div>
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

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-3 sm:p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold sm:text-2xl">{value}</p>
    </Card>
  );
}
