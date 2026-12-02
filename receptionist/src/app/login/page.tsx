import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Card, Field, inputClass } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";
import { login } from "./actions";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center p-6">
      <h1 className="mb-1 text-center text-2xl font-bold">{APP_NAME}</h1>
      <p className="mb-6 text-center text-sm text-slate-500">Log in to manage your restaurant</p>
      <Card>
        <ActionForm action={login} className="space-y-4">
          <input type="hidden" name="next" value={typeof next === "string" ? next : "/dashboard"} />
          <Field label="Email">
            <input name="email" type="email" autoComplete="email" required className={inputClass} />
          </Field>
          <Field label="Password">
            <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
          </Field>
          <SubmitButton className="w-full">Log in</SubmitButton>
        </ActionForm>
      </Card>
      <p className="mt-4 text-center text-xs text-slate-500">
        Forgot your password? Contact your account manager to reset it.
      </p>
    </main>
  );
}
