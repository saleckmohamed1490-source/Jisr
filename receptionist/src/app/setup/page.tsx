import { notFound } from "next/navigation";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, inputClass } from "@/components/ui";
import { env } from "@/lib/env";
import { createAdminAccount, setupTokenValid } from "./actions";

export const metadata = { title: "First-time setup", robots: { index: false } };

/** One-time admin setup: /setup?token=SETUP_TOKEN. 404 for everyone else. */
export default async function SetupPage({ searchParams }: PageProps<"/setup">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !(await setupTokenValid(token))) notFound();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-1 flex-col justify-center p-6">
      <h1 className="mb-1 text-center text-2xl font-bold">First-time setup</h1>
      <p className="mb-6 text-center text-sm text-zinc-500">
        Choose the password for your admin login: <b>{env.adminEmails()[0]}</b>
      </p>
      <Card>
        <ActionForm action={createAdminAccount} className="space-y-4">
          <input type="hidden" name="token" value={token} />
          <Field label="Password (8+ characters)">
            <input name="password" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
          </Field>
          <Field label="Repeat password">
            <input name="confirm" type="password" minLength={8} required autoComplete="new-password" className={inputClass} />
          </Field>
          <SubmitButton className="w-full">Create my admin login</SubmitButton>
        </ActionForm>
      </Card>
      <Link href="/login" className="mt-4 text-center text-sm text-indigo-600 hover:underline">Go to login →</Link>
    </main>
  );
}
