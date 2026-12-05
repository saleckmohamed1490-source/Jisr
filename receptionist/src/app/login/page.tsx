import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  ChevronDown,
  Clock,
  Share2,
  Languages,
  MessageCircle,
  PhoneCall,
  PhoneForwarded,
  ShoppingBag,
} from "lucide-react";
import { BUSINESS_TYPE_KEYS, BUSINESS_TYPES } from "@/lib/business-types";
import { ScrollReveal } from "@/components/scroll-reveal";
import { SiteFooter } from "@/components/site-chrome";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/logo";
import { login } from "./actions";

export const metadata = { title: "Log in" };

const BENEFITS = [
  {
    icon: PhoneCall,
    title: "Answers every call",
    text: "Picks up in a second, 24/7. Customers get answers about hours, prices and policies, with no hold music.",
  },
  {
    icon: CalendarCheck,
    title: "Books appointments & tables",
    text: "Checks your opening hours, collects name, phone and time, then saves the booking for you.",
  },
  {
    icon: ShoppingBag,
    title: "Takes orders",
    text: "Only items you sell, at your real prices. Sold-out items are refused automatically.",
  },
  {
    icon: MessageCircle,
    title: "Chats on your website",
    text: "One line of code adds a chat bubble that answers like your best employee.",
  },
  {
    icon: Share2,
    title: "Replies to DMs",
    text: "Instagram and Facebook messages answered instantly, so you stop losing customers to slow replies.",
  },
  {
    icon: PhoneForwarded,
    title: "Hands off to you",
    text: "Complaints and special requests become a call-back task, with a summary of what the customer said.",
  },
];

const STEPS = [
  {
    title: "Create your account",
    text: "Pick your business type and answer a few quick questions. About 5 minutes.",
  },
  {
    title: "Add what you sell",
    text: "Paste your menu, services or prices and your common questions. The AI only says what you wrote.",
  },
  {
    title: "Go live",
    text: "Share your chat link or forward your calls. Every conversation shows up in your dashboard.",
  },
];

const FEATURES = [
  {
    icon: PhoneCall,
    title: "Answers every call, 24/7",
    text: "A natural voice assistant that knows your menu and hours.",
  },
  {
    icon: MessageCircle,
    title: "Website chat & Instagram DMs",
    text: "Same assistant, replies in English or Spanish.",
  },
  {
    icon: CalendarCheck,
    title: "Reservations & pickup orders",
    text: "Saved here and sent to you instantly.",
  },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  if (process.env.SUPABASE_SECRET_KEY?.trim() && (await getCurrentUser()))
    redirect("/dashboard");

  return (
    <>
      <main className="flex min-h-screen flex-col lg:grid lg:grid-cols-2">
        {/* Brand panel */}
        <section className="relative hidden overflow-hidden bg-zinc-950 p-12 text-white lg:flex lg:flex-col">
          <div className="pointer-events-none absolute -left-32 -top-32 size-[28rem] rounded-full bg-indigo-600/30 blur-3xl blob" />
          <div className="pointer-events-none absolute -bottom-40 right-0 size-[30rem] rounded-full bg-violet-600/25 blur-3xl blob blob-slow" />
          <div className="relative">
            <Logo light href="/" />
          </div>
          <div className="relative my-auto max-w-md reveal">
            <h2 className="text-4xl font-semibold leading-tight tracking-tight">
              Never miss a call
              <br />
              <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">
                again.
              </span>
            </h2>
            <p className="mt-4 text-zinc-400">
              Your AI receptionist works every shift, so your team can focus on
              guests.
            </p>
            <ul className="stagger-left mt-10 space-y-5 [--stagger:120ms]">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="group flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15 transition-all duration-300 group-hover:scale-110 group-hover:bg-white/15">
                    <Icon className="size-5 text-indigo-300" />
                  </span>
                  <div>
                    <p className="font-medium">{title}</p>
                    <p className="text-sm text-zinc-400">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-xs text-zinc-500">© AI Receptionist</p>
        </section>

        {/* Mobile brand header */}
        <section className="relative overflow-hidden bg-zinc-950 px-6 pb-20 pt-10 text-white lg:hidden">
          <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-indigo-600/40 blur-3xl blob" />
          <div className="pointer-events-none absolute -right-20 top-10 size-64 rounded-full bg-violet-600/35 blur-3xl blob blob-slow" />
          <div className="relative">
            <Logo light href="/" />
            <h2 className="reveal mt-10 text-3xl font-semibold leading-tight tracking-tight">
              Never miss a call{" "}
              <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">
                again.
              </span>
            </h2>
            <div className="stagger mt-5 flex flex-wrap gap-2 [--stagger:90ms]">
              {FEATURES.map(({ icon: Icon, title }) => (
                <span
                  key={title}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-zinc-200 ring-1 ring-white/15 backdrop-blur transition-all duration-300 hover:scale-105 hover:bg-white/15"
                >
                  <Icon className="size-3.5 text-indigo-300" />
                  {title.split(",")[0].split(" & ")[0]}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Form */}
        <section className="relative -mt-10 flex flex-col items-center rounded-t-3xl bg-zinc-50 px-6 pb-12 pt-10 lg:mt-0 lg:justify-center lg:rounded-none lg:bg-transparent lg:py-12">
          <div className="reveal w-full max-w-sm rounded-2xl bg-white p-6 [--i:2] shadow-xl shadow-zinc-900/5 ring-1 ring-zinc-200/70 lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0">
            <h1 className="reveal text-2xl font-semibold tracking-tight [--i:3]">
              Welcome back 👋
            </h1>
            <p className="reveal mt-1.5 text-sm text-zinc-500 [--i:4]">
              Log in to manage your business.
            </p>

            <ActionForm
              action={login}
              className="stagger mt-7 space-y-5 [--stagger:90ms] [--stagger-start:350ms]"
            >
              <input
                type="hidden"
                name="next"
                value={typeof next === "string" ? next : "/dashboard"}
              />
              <Field label="Email">
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@business.com"
                  className={inputClass}
                />
              </Field>
              <Field label="Password">
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  className={inputClass}
                />
              </Field>
              <SubmitButton className="h-11 w-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-lg shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/35">
                Log in
              </SubmitButton>
            </ActionForm>

            <div className="reveal-fade my-6 flex items-center gap-3 text-xs text-zinc-400 [--i:7]">
              <span className="h-px flex-1 bg-zinc-200" /> New here?{" "}
              <span className="h-px flex-1 bg-zinc-200" />
            </div>
            <Link
              href="/signup"
              className="reveal group flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-medium text-white shadow-lg shadow-blue-600/25 transition-all duration-300 hover:scale-[1.03] hover:bg-blue-500 hover:shadow-xl hover:shadow-blue-600/35 active:scale-[0.98] [--i:8]"
            >
              Create an account
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <p className="reveal-fade mt-2 text-center text-xs text-zinc-500 [--i:9]">
              Free for 7 days. No credit card needed.
            </p>
          </div>
          <p className="reveal-fade mt-6 text-center text-xs text-zinc-500 [--i:10]">
            Forgot your password? Contact your account manager.
          </p>
          <a
            href="#how-it-helps"
            className="reveal-fade mt-8 flex flex-col items-center gap-1 text-xs font-medium text-indigo-600 transition-colors hover:text-indigo-500 [--i:11]"
          >
            See how it helps your business
            <ChevronDown className="size-5 animate-bounce" />
          </a>
        </section>
      </main>

      {/* ------------------------------------------------ Below the fold */}
      <div className="bg-white">
        <section
          id="how-it-helps"
          className="mx-auto max-w-6xl scroll-mt-6 px-6 py-20"
        >
          <ScrollReveal>
            <p className="text-center text-sm font-medium text-indigo-600">
              What it does
            </p>
            <h2 className="mx-auto mt-2 max-w-2xl text-center text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              A receptionist that never sleeps, never gets busy, never forgets
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-zinc-500">
              Every missed call is a missed customer. Your AI receptionist
              handles the routine so you can focus on the work.
            </p>
          </ScrollReveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map(({ icon: Icon, title, text }, i) => (
              <ScrollReveal key={title} index={i % 3}>
                <div className="lift h-full rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-4 font-semibold text-zinc-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                    {text}
                  </p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden bg-zinc-950 py-20 text-white">
          <div className="pointer-events-none absolute -left-24 top-0 size-96 rounded-full bg-indigo-600/25 blur-3xl blob" />
          <div className="pointer-events-none absolute -right-24 bottom-0 size-96 rounded-full bg-violet-600/20 blur-3xl blob blob-slow" />
          <div className="relative mx-auto max-w-5xl px-6">
            <ScrollReveal>
              <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
                Live in three simple steps
              </h2>
            </ScrollReveal>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <ScrollReveal key={s.title} index={i}>
                  <li className="lift-sm h-full list-none rounded-2xl bg-white/5 p-6 ring-1 ring-white/10 backdrop-blur">
                    <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-sm font-semibold">
                      {i + 1}
                    </span>
                    <h3 className="mt-4 font-semibold">{s.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                      {s.text}
                    </p>
                  </li>
                </ScrollReveal>
              ))}
            </ol>
            <ScrollReveal index={1}>
              <div className="mx-auto mt-12 flex max-w-lg flex-wrap justify-center gap-x-8 gap-y-3 text-sm text-zinc-300">
                <span className="flex items-center gap-2">
                  <Clock className="size-4 text-indigo-300" /> Works 24/7
                </span>
                <span className="flex items-center gap-2">
                  <Languages className="size-4 text-indigo-300" /> English &amp;
                  Spanish
                </span>
                <span className="flex items-center gap-2">
                  <PhoneCall className="size-4 text-indigo-300" /> Phone, chat
                  &amp; DMs
                </span>
              </div>
            </ScrollReveal>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-20">
          <ScrollReveal>
            <h2 className="text-center text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Built for businesses like yours
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-zinc-500">
              Not just restaurants. Choose your type and the questions, wording
              and features adapt automatically.
            </p>
          </ScrollReveal>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            {BUSINESS_TYPE_KEYS.map((k, i) => (
              <ScrollReveal key={k} index={i % 4}>
                <div className="lift-sm flex h-full flex-col items-center rounded-2xl border border-zinc-200 bg-zinc-50/60 p-5 text-center">
                  <span className="text-3xl">{BUSINESS_TYPES[k].emoji}</span>
                  <p className="mt-2 text-sm font-medium text-zinc-900">
                    {BUSINESS_TYPES[k].label}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {BUSINESS_TYPES[k].blurb}
                  </p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </section>

        <section className="px-6 pb-20">
          <ScrollReveal>
            <div className="relative mx-auto max-w-3xl overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 p-10 text-center text-white shadow-xl shadow-indigo-600/25">
              <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-white/10 blur-2xl blob" />
              <h2 className="relative text-2xl font-semibold tracking-tight sm:text-3xl">
                Stop missing customers today
              </h2>
              <p className="relative mt-2 text-indigo-100">
                Free for 7 days. Set up in about 5 minutes.
              </p>
              <div className="relative mt-6 flex flex-wrap justify-center gap-3">
                <Link
                href="/signup"
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-medium text-indigo-700 shadow-md transition-all duration-300 hover:scale-[1.03] hover:bg-indigo-50 hover:shadow-lg active:scale-[0.98]"
              >
                Create an account
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
                <Link
                href="/#pricing"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-white/30 bg-white/10 px-6 text-sm font-medium text-white transition-all duration-300 hover:scale-[1.03] hover:bg-white/20 active:scale-[0.98]"
              >
                See pricing
              </Link>
              </div>
            </div>
          </ScrollReveal>
        </section>
        <SiteFooter />
      </div>
    </>
  );
}
