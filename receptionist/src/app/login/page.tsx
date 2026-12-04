import { redirect } from "next/navigation";
import { CalendarCheck, MessageCircle, PhoneCall } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/logo";
import { login } from "./actions";

export const metadata = { title: "Log in" };

const FEATURES = [
  { icon: PhoneCall, title: "Answers every call, 24/7", text: "A natural voice assistant that knows your menu and hours." },
  { icon: MessageCircle, title: "Website chat & Instagram DMs", text: "Same assistant, replies in English or Spanish." },
  { icon: CalendarCheck, title: "Reservations & pickup orders", text: "Saved here and sent to you instantly." },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  if (process.env.SUPABASE_SECRET_KEY?.trim() && (await getCurrentUser())) redirect("/dashboard");

  return (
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
            <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">again.</span>
          </h2>
          <p className="mt-4 text-zinc-400">Your AI receptionist works every shift, so your team can focus on guests.</p>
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
            <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">again.</span>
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
          <h1 className="reveal text-2xl font-semibold tracking-tight [--i:3]">Welcome back 👋</h1>
          <p className="reveal mt-1.5 text-sm text-zinc-500 [--i:4]">Log in to manage your restaurant.</p>

          <ActionForm action={login} className="stagger mt-7 space-y-5 [--stagger:90ms] [--stagger-start:350ms]">
            <input type="hidden" name="next" value={typeof next === "string" ? next : "/dashboard"} />
            <Field label="Email">
              <input name="email" type="email" autoComplete="email" required placeholder="you@restaurant.com" className={inputClass} />
            </Field>
            <Field label="Password">
              <input name="password" type="password" autoComplete="current-password" required placeholder="••••••••" className={inputClass} />
            </Field>
            <SubmitButton className="h-11 w-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-lg shadow-indigo-600/25 hover:shadow-xl hover:shadow-indigo-600/35">
              Log in
            </SubmitButton>
          </ActionForm>
        </div>
        <p className="reveal-fade mt-6 text-center text-xs text-zinc-500 [--i:8]">Forgot your password? Contact your account manager.</p>
      </section>
    </main>
  );
}
