"use client";

/** Shown when a page crashes. The real error is in the server logs. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-slate-600">{error.message || "Unexpected error."}</p>
      {error.digest ? <p className="text-xs text-slate-400">Error code: {error.digest}</p> : null}
      <button onClick={reset} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
        Try again
      </button>
    </main>
  );
}
