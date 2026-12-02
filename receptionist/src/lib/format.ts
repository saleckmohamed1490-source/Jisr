export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value));
}

/** Show a date in the RESTAURANT's timezone, e.g. "Fri, Dec 5, 7:00 PM". */
export function formatDateTime(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export type TrialInfo = { label: string; tone: "green" | "yellow" | "red" | "gray" };

export function trialInfo(
  status: string,
  trialEndsAt: string | null,
  now: Date = new Date(),
): TrialInfo {
  if (status === "active") return { label: "Active", tone: "green" };
  if (status === "paused") return { label: "Paused", tone: "gray" };
  if (!trialEndsAt) return { label: "Trial", tone: "yellow" };
  const msLeft = new Date(trialEndsAt).getTime() - now.getTime();
  if (msLeft <= 0) return { label: "Trial expired", tone: "red" };
  const days = Math.ceil(msLeft / 86_400_000);
  return { label: `Trial · ${days} day${days === 1 ? "" : "s"} left`, tone: "yellow" };
}

export const CHANNEL_LABELS: Record<string, string> = {
  phone: "Phone",
  web_chat: "Website chat",
  instagram: "Instagram",
  facebook: "Facebook",
};

/**
 * HTML <input type="datetime-local"> value ("2026-12-05T19:00") in a timezone
 * <-> ISO UTC string. Used by forms that edit dates.
 */
export function zonedLocalToIso(local: string, timeZone: string): string {
  const [datePart, timePart] = local.split("T");
  const [y, mo, d] = datePart.split("-").map(Number);
  const [h, mi] = timePart.split(":").map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  // Find the timezone offset at that moment and correct for it (twice handles DST edges).
  let guess = asUtc;
  for (let i = 0; i < 2; i++) {
    const offset = tzOffsetMs(new Date(guess), timeZone);
    guess = asUtc - offset;
  }
  return new Date(guess).toISOString();
}

function tzOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}
