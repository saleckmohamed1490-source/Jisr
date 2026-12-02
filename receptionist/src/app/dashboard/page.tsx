import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Store } from "lucide-react";
import { getOwnedRestaurants, requireUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { Card } from "@/components/ui";
import { logout } from "@/app/login/actions";

/** /dashboard -> sends each person to the right place. */
export default async function DashboardIndex() {
  const user = await requireUser();
  const restaurants = await getOwnedRestaurants(user.email);

  if (restaurants.length === 1) redirect(`/dashboard/${restaurants[0].id}`);
  if (restaurants.length === 0 && user.isAdmin) redirect("/admin");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8 flex justify-center">
        <Logo />
      </div>
      <Card>
        {restaurants.length === 0 ? (
          <>
            <h1 className="text-lg font-semibold">No restaurant linked yet</h1>
            <p className="mt-2 text-sm text-zinc-600">
              Your login ({user.email}) isn&apos;t connected to a restaurant yet. Please contact your account manager.
            </p>
          </>
        ) : (
          <>
            <h1 className="mb-4 text-lg font-semibold">Choose a restaurant</h1>
            <ul className="space-y-2">
              {restaurants.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/dashboard/${r.id}`}
                    className="flex items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <Store className="size-5 text-indigo-600" />
                    <span className="flex-1 font-medium">{r.name}</span>
                    <ChevronRight className="size-4 text-zinc-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <form action={logout} className="mt-4 text-center">
        <button className="text-sm text-zinc-500 hover:text-zinc-900">Log out</button>
      </form>
    </main>
  );
}
