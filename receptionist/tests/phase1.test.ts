import { describe, it, expect } from "vitest";
import { parseHoursForm, formatRanges, to12h } from "@/lib/hours";
import { trialInfo, zonedLocalToIso, formatDateTime } from "@/lib/format";
import {
  menuItemSchema,
  restaurantAdminSchema,
  restaurantSettingsSchema,
  parseTags,
  slugify,
} from "@/lib/validation";
import { WEEKDAYS } from "@/lib/types";

function hoursForm(overrides: Record<string, string> = {}) {
  const f = new FormData();
  for (const d of WEEKDAYS) {
    f.set(`${d}_open1`, "11:00");
    f.set(`${d}_close1`, "22:00");
  }
  for (const [k, v] of Object.entries(overrides)) f.set(k, v);
  return f;
}

describe("opening hours", () => {
  it("parses a normal week", () => {
    const r = parseHoursForm(hoursForm());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.hours.monday).toEqual([{ open: "11:00", close: "22:00" }]);
  });

  it("supports closed days, two shifts and after-midnight closing", () => {
    const r = parseHoursForm(
      hoursForm({
        monday_closed: "on",
        sunday_open2: "17:00",
        sunday_close2: "21:00",
        saturday_close1: "02:00",
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.hours.monday).toEqual([]);
    expect(r.hours.sunday).toHaveLength(2);
    expect(r.hours.saturday).toEqual([{ open: "11:00", close: "02:00" }]);
  });

  it("rejects a half-filled day", () => {
    const r = parseHoursForm(hoursForm({ tuesday_close1: "" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/Tuesday/);
  });

  it("formats hours for humans", () => {
    expect(to12h("00:30")).toBe("12:30 AM");
    expect(to12h("17:05")).toBe("5:05 PM");
    expect(formatRanges([])).toBe("Closed");
    expect(formatRanges([{ open: "11:00", close: "22:00" }])).toBe("11:00 AM – 10:00 PM");
  });
});

describe("trial status", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  it("counts days left", () => {
    expect(trialInfo("trial", "2026-12-05T12:00:00Z", now).label).toBe("Trial · 3 days left");
  });
  it("shows expired trials in red", () => {
    expect(trialInfo("trial", "2026-12-01T12:00:00Z", now)).toEqual({ label: "Trial expired", tone: "red" });
  });
  it("shows active/paused", () => {
    expect(trialInfo("active", null, now).tone).toBe("green");
    expect(trialInfo("paused", null, now).tone).toBe("gray");
  });
});

describe("timezones", () => {
  it("converts restaurant local time to UTC (Houston, winter = UTC-6)", () => {
    expect(zonedLocalToIso("2026-12-05T19:00", "America/Chicago")).toBe("2026-12-06T01:00:00.000Z");
  });
  it("handles summer time (UTC-5)", () => {
    expect(zonedLocalToIso("2026-07-04T12:00", "America/Chicago")).toBe("2026-07-04T17:00:00.000Z");
  });
  it("formats in the restaurant timezone", () => {
    expect(formatDateTime("2026-12-06T01:00:00.000Z", "America/Chicago")).toBe("Sat, Dec 5, 7:00 PM");
  });
});

describe("validation", () => {
  it("slugifies names", () => {
    expect(slugify("Saleck's Grill")).toBe("salecks-grill");
    expect(slugify("  Café Olé!! ")).toBe("cafe-ole");
  });

  it("parses dietary tags", () => {
    expect(parseTags("Vegan, gluten-free,, vegan ")).toEqual(["vegan", "gluten-free"]);
  });

  it("accepts a valid menu item and rounds price", () => {
    const r = menuItemSchema.safeParse({
      category: "Burgers",
      name: "Classic Burger",
      description: "",
      price: "13.499",
      is_available: true,
      dietary_tags: [],
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.price).toBe(13.5);
      expect(r.data.description).toBeNull();
    }
  });

  it("rejects a negative price", () => {
    const r = menuItemSchema.safeParse({
      category: "Burgers",
      name: "X",
      price: "-1",
      is_available: true,
      dietary_tags: [],
    });
    expect(r.success).toBe(false);
  });

  const base = {
    name: "Saleck's Grill",
    phone: "+1 713-555-0142",
    address: "",
    timezone: "America/Chicago",
    cuisine: "",
    languages: ["en", "es"],
    notification_email: "Owner@Example.com",
    notification_phone: "",
  };

  it("validates owner settings and normalizes email", () => {
    const r = restaurantSettingsSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.notification_email).toBe("owner@example.com");
      expect(r.data.notification_phone).toBeNull();
    }
  });

  it("rejects bad timezone and bad email", () => {
    expect(restaurantSettingsSchema.safeParse({ ...base, timezone: "Mars/Base" }).success).toBe(false);
    expect(restaurantSettingsSchema.safeParse({ ...base, notification_email: "nope" }).success).toBe(false);
  });

  it("validates admin fields", () => {
    const ok = restaurantAdminSchema.safeParse({
      ...base,
      slug: "salecks-grill",
      owner_email: "",
      plan: "pro",
      status: "trial",
      trial_ends_at: "2026-12-09",
    });
    expect(ok.success).toBe(true);
    const bad = restaurantAdminSchema.safeParse({
      ...base,
      slug: "Saleck's Grill",
      owner_email: "",
      plan: "pro",
      status: "trial",
      trial_ends_at: "",
    });
    expect(bad.success).toBe(false);
  });
});

import { dateParts, timeAgo } from "@/lib/format";
describe("date display", () => {
  it("splits a date for the calendar block", () => {
    expect(dateParts("2026-12-06T01:00:00.000Z", "America/Chicago")).toEqual({ weekday: "Sat", day: "5", month: "Dec", time: "7:00 PM" });
  });
  it("shows relative time", () => {
    const now = new Date("2026-12-02T12:00:00Z");
    expect(timeAgo("2026-12-02T10:00:00Z", "America/Chicago", now)).toBe("2h ago");
    expect(timeAgo("2026-11-01T10:00:00Z", "America/Chicago", now)).toBe("Nov 1");
  });
});
