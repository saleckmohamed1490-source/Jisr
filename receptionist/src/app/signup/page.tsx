import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, inputClass } from "@/components/ui";
import { Logo } from "@/components/logo";
import { signup } from "./actions";

export const metadata = { title: "Start your free trial" };

const PERKS = ["7-day free trial", "Ready in about 5 minutes", "Works for restaurants, shops, salons, clinics & more"];

export default async function SignupPage() {
  if (process.env.SUPABASE_SECRET_KEY?.trim() && (await getCurrentUser())) redirect("/dashboard");

  return (
    <main className="relative flex min-h-screen flex-col items-center overflow-hidden bg-zinc-50 px-6 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-indigo-500/20 blur-3xl blob" />
      <div className="pointer-events-none absolute -right-24 top-40 size-72 rounded-full bg-violet-500/20 blur-3xl blob blob-slow" />
      <div className="relative w-full max-w-sm">
        <div className="reveal mb-8 flex justify-center">
          <Logo href="/" />
        </div>
        <div className="reveal rounded-2xl bg-white p-6 shadow-xl shadow-zinc-900/5 ring-1 ring-zinc-200/70 [--i:1]">
          <h1 className="text-2xl font-semibold tracking-tight">Start your free trial</h1>
          <ul className="mt-3 space-y-1.5">
            {PERKS.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm text-zinc-600">
                <Check className="mt-0.5 size-4 shrink-0 text-indigo-600" /> {p}
              </li>
            ))}
          </ul>
          <ActionForm action={signup} className="stagger mt-6 space-y-4 [--stagger:80ms] [--stagger-start:250ms]">
            <Field label="Email">
              <input name="email" type="email" autoComplete="email" required placeholder="you@business.com" className={inputClass} />
            </Field>
            <Field label="Password" hint="At least 8 characters.">
              <input name="password" type="password" autoComplete="new-password" required minLength={8} className={inputClass} />
            </Field>
            <label className="flex items-start gap-2 text-xs text-zinc-600">
              <input type="checkbox" name="terms" className="mt-0.5 size-4 accent-indigo-600" />
              <span>
                I agree to the{" "}
                <Link href="/terms" className="text-indigo-600 underline" target="_blank">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-indigo-600 underline" target="_blank">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            <SubmitButton className="h-11 w-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-lg shadow-indigo-600/25">
              Create my account
            </SubmitButton>
          </ActionForm>
        </div>
        <p className="reveal-fade mt-6 text-center text-sm text-zinc-500 [--i:6]">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-indigo-600 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
