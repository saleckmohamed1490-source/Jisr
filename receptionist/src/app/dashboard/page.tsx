import Link from "next/link";
import { redirect } from "next/navigation";
import { getOwnedRestaurants, requireUser } from "@/lib/auth";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui";

/** /dashboard -> sends each person to the right place. */
export default async function DashboardIndex() {
  const user = await requireUser();
  const restaurants = await getOwnedRestaurants(user.email);

  if (restaurants.length === 1) redirect(`/dashboard/${restaurants[0].id}`);
  if (restaurants.length === 0 && user.isAdmin) redirect("/admin");

  return (
    <>
      <AppHeader email={user.email} isAdmin={user.isAdmin} />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-10">
        {restaurants.length === 0 ? (
          <Card>
            <h1 className="font-semibold">No restaurant linked yet</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your login ({user.email}) isn&apos;t connected to a restaurant yet. Please contact your account manager.
            </p>
          </Card>
        ) : (
          <Card>
            <h1 className="mb-3 font-semibold">Choose a restaurant</h1>
            <ul className="divide-y divide-slate-100">
              {restaurants.map((r) => (
                <li key={r.id}>
                  <Link href={`/dashboard/${r.id}`} className="block py-3 hover:text-slate-600">
                    {r.name}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </main>
    </>
  );
}
