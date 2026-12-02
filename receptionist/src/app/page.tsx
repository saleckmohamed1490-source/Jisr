import Link from "next/link";
import { APP_NAME } from "@/lib/brand";

// Temporary home page. Phase 5 replaces it with the sales landing page.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold">{APP_NAME}</h1>
      <p className="text-slate-600">Never miss a call again.</p>
      <Link href="/login" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
        Log in
      </Link>
    </main>
  );
}
