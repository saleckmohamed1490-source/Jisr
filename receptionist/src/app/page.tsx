import { ArrowRight, CalendarCheck, Check, Clock, Languages, MessageCircle, PhoneCall, ShoppingBag } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { PLANS } from "@/lib/types";

const FEATURES = [
  { icon: PhoneCall, title: "Answers every call", text: "A natural voice that knows your menu, hours and policies — even in the dinner rush." },
  { icon: MessageCircle, title: "Website chat & DMs", text: "The same assistant replies on your website and Instagram / Facebook messages." },
  { icon: CalendarCheck, title: "Takes reservations", text: "Checks your opening hours, collects name, phone and party size, then saves it for you." },
  { icon: ShoppingBag, title: "Pickup orders", text: "Only items on your menu, real prices, sold-out dishes refused automatically." },
  { icon: Languages, title: "English & Spanish", text: "Replies in your customer's language." },
  { icon: Clock, title: "Works 24/7", text: "No sick days, no hold music, no missed calls after closing." },
];

const PLAN_FEATURES: Record<keyof typeof PLANS, string[]> = {
  starter: ["150 call minutes a month", "Bookings, orders & questions", "Dashboard with every conversation", "Call-back alerts"],
  pro: ["500 call minutes a month", "Everything in Starter", "Website chat widget", "Instagram & Facebook messages", "Priority setup & support"],
  business: ["Everything in Pro", "1,200 call minutes a month", "Multiple locations", "Dedicated onboarding"],
};

export default function Home() {
  return (
    <div className="bg-white">
      {/* Hero */}
      <div className="relative overflow-hidden bg-zinc-950 text-white">
        <div className="pointer-events-none absolute left-1/2 top-0 size-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600/30 blur-3xl blob" />
        <div className="pointer-events-none absolute -right-40 bottom-0 size-[28rem] rounded-full bg-violet-600/20 blur-3xl blob blob-slow" />
        <SiteHeader dark />
        <section className="stagger relative mx-auto flex max-w-3xl flex-col items-center px-6 pb-28 pt-16 text-center sm:pt-24 [--stagger:110ms]">
          <span className="mb-6 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-zinc-300">
            AI receptionist for restaurants and local businesses
          </span>
          <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
            Never miss a call{" "}
            <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">again.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-zinc-400">
            Answers your phone, website chat and Instagram DMs 24/7. Takes reservations and pickup orders, and shows you
            every conversation.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/signup" className="h-11 px-5 text-[15px]">
              Start free trial <ArrowRight className="size-4" />
            </ButtonLink>
            <ButtonLink
              href="#pricing"
              variant="secondary"
              className="h-11 border-white/15 bg-white/5 px-5 text-[15px] text-white hover:bg-white/10"
            >
              See pricing
            </ButtonLink>
            <ButtonLink
              href="/login"
              variant="secondary"
              className="h-11 border-white/15 bg-white/5 px-5 text-[15px] text-white hover:bg-white/10"
            >
              Log in
            </ButtonLink>
          </div>
        </section>
      </div>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="text-center text-3xl font-semibold tracking-tight text-zinc-900">Your new front-of-house teammate</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-zinc-500">
          Every missed call is a missed table or order. Your AI receptionist picks up every time.
        </p>
        <div className="stagger mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="lift group rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm hover:border-indigo-200">
              <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 transition-all duration-300 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold text-zinc-900">{title}</h3>
              <p className="mt-1.5 text-sm text-zinc-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-6 bg-zinc-50 py-20">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight text-zinc-900">Simple monthly pricing</h2>
          <p className="mt-3 text-center text-zinc-500">Free trial. No setup fee. Cancel anytime.</p>
          <div className="stagger mt-12 grid gap-6 md:grid-cols-3">
            {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((key) => {
              const plan = PLANS[key];
              const featured = key === "pro";
              return (
                <div
                  key={key}
                  className={`lift relative rounded-2xl bg-white p-7 shadow-sm ${
                    featured ? "ring-2 ring-indigo-600" : "ring-1 ring-zinc-200"
                  }`}
                >
                  {featured ? (
                    <span className="absolute -top-3 left-7 rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-medium text-white">
                      Most popular
                    </span>
                  ) : null}
                  <h3 className="text-lg font-semibold text-zinc-900">{key[0].toUpperCase() + key.slice(1)}</h3>
                  <p className="mt-1 text-sm text-zinc-500">{plan.minutes.toLocaleString("en-US")} call minutes / month</p>
                  <p className="mt-5">
                    <span className="text-4xl font-semibold tracking-tight text-zinc-900">${plan.price}</span>
                    <span className="text-zinc-500"> / month per location</span>
                  </p>
                  <ul className="mt-6 space-y-2.5">
                    {PLAN_FEATURES[key].map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-zinc-700">
                        <Check className="mt-0.5 size-4 shrink-0 text-indigo-600" /> {f}
                      </li>
                    ))}
                  </ul>
                  <ButtonLink href="/signup" variant={featured ? "primary" : "secondary"} className="mt-7 w-full justify-center">
                    Start free trial
                  </ButtonLink>
                </div>
              );
            })}
          </div>
          <p className="mt-8 text-center text-sm text-zinc-500">
            Prices in USD. Extra call minutes are billed at the rate shown in your plan. 14-day money-back guarantee on your first payment.
          </p>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
