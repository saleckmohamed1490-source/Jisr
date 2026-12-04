import { Settings } from "lucide-react";
import { Logo } from "@/components/logo";

export const metadata = { title: "Setup not finished" };

/** Shown instead of the dashboard while SUPABASE_SECRET_KEY is missing on the server. */
export default function SetupIncompletePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl shadow-zinc-900/5 ring-1 ring-zinc-200/70">
        <div className="mb-6 flex justify-center">
          <Logo href="/" />
        </div>
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-1 ring-amber-100">
          <Settings className="size-6" />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-zinc-900">Almost ready</h1>
        <p className="mt-2 text-sm text-zinc-600">
          The server key <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">SUPABASE_SECRET_KEY</code> is not set
          yet. Add it in Vercel → Settings → Environment Variables, then redeploy.
        </p>
      </div>
    </main>
  );
}
