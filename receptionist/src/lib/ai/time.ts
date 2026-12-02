import { WEEKDAYS, type OpeningHours, type Weekday } from "@/lib/types";

/** Day name + minutes since midnight for a moment, in the restaurant's timezone. */
export function localParts(date: Date, timeZone: string): { day: Weekday; minutes: number; ymd: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    day: get("weekday").toLowerCase() as Weekday,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    ymd: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Is the restaurant open at this moment? A closing time that is not later than
 * the opening time means "after midnight" (e.g. 18:00–02:00).
 */
export function isOpenAt(hours: OpeningHours, when: Date, timeZone: string): boolean {
  const { day, minutes } = localParts(when, timeZone);
  const prevDay = WEEKDAYS[(WEEKDAYS.indexOf(day) + 6) % 7];

  for (const r of hours[day] ?? []) {
    const open = toMin(r.open);
    const close = toMin(r.close);
    if (close > open ? minutes >= open && minutes < close : minutes >= open) return true;
  }
  // Yesterday's late-night range spilling into today.
  for (const r of hours[prevDay] ?? []) {
    const open = toMin(r.open);
    const close = toMin(r.close);
    if (close <= open && minutes < close) return true;
  }
  return false;
}

/** "Saturday, December 5, 2026 at 7:00 PM" in the restaurant's timezone (also fed to the AI as "now"). */
export function describeMoment(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
