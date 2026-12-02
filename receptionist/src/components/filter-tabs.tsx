import Link from "next/link";

/** Segmented control like "Upcoming | New | Past | All", driven by ?filter=. */
export function FilterTabs({
  base,
  current,
  options,
}: {
  base: string;
  current: string;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <div className="no-scrollbar mb-5 overflow-x-auto">
      <div className="inline-flex gap-1 rounded-xl bg-zinc-100 p-1">
        {options.map(([value, label]) => (
          <Link
            key={value}
            href={`${base}?filter=${value}`}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              current === value ? "bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200/80" : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function pickFilter<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  return typeof raw === "string" && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}
