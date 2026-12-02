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
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-zinc-950 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -left-32 -top-32 size-[28rem] rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 size-[30rem] rounded-full bg-violet-600/25 blur-3xl" />
        <div className="relative">
          <Logo light href="/" />
        </div>
        <div className="relative my-auto max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Never miss a call
            <br />
            <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">again.</span>
          </h2>
          <p className="mt-4 text-zinc-400">Your AI receptionist works every shift, so your team can focus on guests.</p>
          <ul className="mt-10 space-y-5">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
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

      {/* Form */}
      <section className="flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo href="/" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-1.5 text-sm text-zinc-500">Log in to manage your restaurant.</p>

          <ActionForm action={login} className="mt-8 space-y-5">
            <input type="hidden" name="next" value={typeof next === "string" ? next : "/dashboard"} />
            <Field label="Email">
              <input name="email" type="email" autoComplete="email" required placeholder="you@restaurant.com" className={inputClass} />
            </Field>
            <Field label="Password">
              <input name="password" type="password" autoComplete="current-password" required placeholder="••••••••" className={inputClass} />
            </Field>
            <SubmitButton className="h-10 w-full">Log in</SubmitButton>
          </ActionForm>

          <p className="mt-8 text-center text-xs text-zinc-500">
            Forgot your password? Contact your account manager to reset it.
          </p>
        </div>
      </section>
    </main>
  );
}
