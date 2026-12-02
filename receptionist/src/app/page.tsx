import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";

// Temporary home page. Phase 5 replaces it with the full sales landing page.
export default function Home() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-zinc-950 text-white">
      <div className="pointer-events-none absolute left-1/2 top-0 size-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600/30 blur-3xl" />
      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Logo light href="/" />
        <ButtonLink href="/login" variant="secondary" className="border-white/15 bg-white/5 text-white hover:bg-white/10">
          Log in
        </ButtonLink>
      </header>
      <section className="relative mx-auto flex max-w-3xl flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
        <span className="mb-6 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-zinc-300">
          AI receptionist for restaurants
        </span>
        <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
          Never miss a call{" "}
          <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">again.</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-zinc-400">
          Answers your phone, website chat and Instagram DMs 24/7. Takes reservations and pickup orders, and sends you
          a summary of every conversation.
        </p>
        <div className="mt-8">
          <ButtonLink href="/login" className="h-11 px-5 text-[15px]">
            Go to dashboard <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </section>
    </main>
  );
}
