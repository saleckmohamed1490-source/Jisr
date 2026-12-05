import { redirect } from "next/navigation";
import { getOwnedRestaurants, requireUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { Wizard } from "./wizard";

export const metadata = { title: "Set up your AI receptionist" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const owned = await getOwnedRestaurants(user.email);
  if (owned.length === 1) redirect(`/dashboard/${owned[0].id}`);
  if (owned.length > 1 || user.isAdmin) redirect("/dashboard");

  return (
    <main className="relative min-h-screen overflow-hidden bg-zinc-50 px-4 py-8 sm:py-12">
      <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-indigo-500/15 blur-3xl blob" />
      <div className="pointer-events-none absolute -right-24 top-60 size-72 rounded-full bg-violet-500/15 blur-3xl blob blob-slow" />
      <div className="relative mx-auto w-full max-w-2xl">
        <div className="mb-6 flex justify-center">
          <Logo href="/" />
        </div>
        <Wizard />
      </div>
    </main>
  );
}
