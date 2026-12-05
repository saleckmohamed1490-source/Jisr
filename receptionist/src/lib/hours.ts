import { WEEKDAYS, type OpeningHours, type TimeRange, type Weekday } from "@/lib/types";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

export function isValidTime(t: string): boolean {
  return TIME_RE.test(t);
}

/** Default hours for a new restaurant: 11:00–22:00 every day. */
export function defaultOpeningHours(): OpeningHours {
  return Object.fromEntries(WEEKDAYS.map((d) => [d, [{ open: "11:00", close: "22:00" }]]));
}

/** "17:30" -> "5:30 PM" */
export function to12h(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** 00:00–00:00 is how we store "open 24 hours". */
export const is24h = (r: TimeRange) => r.open === "00:00" && r.close === "00:00";

export function formatRanges(ranges: TimeRange[] | undefined): string {
  if (!ranges || ranges.length === 0) return "Closed";
  if (ranges.some(is24h)) return "Open 24 hours";
  return ranges.map((r) => `${to12h(r.open)} – ${to12h(r.close)}`).join(", ");
}

/**
 * Reads the hours editor form. For each day the form sends:
 *   <day>_closed=on (optional), <day>_open1, <day>_close1, <day>_open2, <day>_close2
 * Returns the hours, or a list of human-readable errors.
 */
export function parseHoursForm(
  form: FormData,
): { ok: true; hours: OpeningHours } | { ok: false; errors: string[] } {
  const hours: OpeningHours = {};
  const errors: string[] = [];

  for (const day of WEEKDAYS) {
    if (form.get(`${day}_closed`) === "on") {
      hours[day] = [];
      continue;
    }
    const ranges: TimeRange[] = [];
    for (const n of [1, 2]) {
      const open = String(form.get(`${day}_open${n}`) ?? "").trim();
      const close = String(form.get(`${day}_close${n}`) ?? "").trim();
      if (!open && !close) continue;
      if (!isValidTime(open) || !isValidTime(close)) {
        errors.push(`${WEEKDAY_LABELS[day]}: please enter both an opening and closing time.`);
        continue;
      }
      if (open === close && open !== "00:00") {
        errors.push(`${WEEKDAY_LABELS[day]}: opening and closing time can't be the same.`);
        continue;
      }
      ranges.push({ open, close }); // close < open is allowed = closes after midnight
    }
    if (ranges.length === 0 && !errors.some((e) => e.startsWith(WEEKDAY_LABELS[day]))) {
      errors.push(`${WEEKDAY_LABELS[day]}: enter hours or tick "Closed".`);
    }
    hours[day] = ranges;
  }
  return errors.length ? { ok: false, errors } : { ok: true, hours };
}
