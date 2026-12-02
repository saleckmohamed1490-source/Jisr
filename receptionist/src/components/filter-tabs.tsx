import Link from "next/link";

/** Small pill links like "Upcoming | Past | All" driven by ?filter=. */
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
    <div className="mb-4 flex flex-wrap gap-2">
      {options.map(([value, label]) => (
        <Link
          key={value}
          href={`${base}?filter=${value}`}
          className={`rounded-full px-3 py-1 text-sm ${
            current === value ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

export function pickFilter<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  return typeof raw === "string" && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}
