import { describe, expect, it } from "vitest";
import { BUSINESS_TYPE_KEYS, BUSINESS_TYPES, businessTypeOf, parseItemLines } from "@/lib/business-types";
import { toolsFor, runTool } from "@/lib/ai/tools";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { formatRanges } from "@/lib/hours";
import { isOpenAt } from "@/lib/ai/time";
import type { Restaurant } from "@/lib/types";

const base = {
  id: "r1", name: "Test Biz", slug: "test-biz", phone: null, address: null, timezone: "America/Chicago",
  opening_hours: {}, cuisine: null, languages: ["en"], owner_email: null, notification_email: null,
  notification_phone: null, plan: "pro", status: "trial", trial_ends_at: null, created_at: "",
} as unknown as Restaurant;
const as = (business_type: string) => ({ ...base, business_type }) as Restaurant;
const names = (r: Restaurant) => toolsFor(r).map((t) => t.function.name);

describe("business types", () => {
  it("every type has FAQ templates with unique keys", () => {
    for (const k of BUSINESS_TYPE_KEYS) {
      const keys = BUSINESS_TYPES[k].faqs.map((f) => f.key);
      expect(keys.length).toBeGreaterThan(0);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it("unknown type falls back to restaurant", () => {
    expect(businessTypeOf("nonsense").key).toBe("restaurant");
    expect(businessTypeOf(undefined).key).toBe("restaurant");
  });
  it("gives each business only the tools that make sense", () => {
    expect(names(as("restaurant"))).toEqual(["create_reservation", "create_order", "request_callback"]);
    expect(names(as("salon"))).toEqual(["create_reservation", "request_callback"]);
    expect(names(as("online_store"))).toEqual(["request_callback"]);
    expect(names(as("retail_store"))).toEqual(["create_order", "request_callback"]);
  });
  it("refuses a tool the business should not have, even if the AI asks for it", async () => {
    const res = await runTool({ db: {} as never, restaurant: as("online_store"), conversationId: "c", now: () => new Date() }, "create_order", {});
    expect(res.ok).toBe(false);
  });
  it("writes the prompt in the business's own words", () => {
    const salon = buildSystemPrompt({ restaurant: as("salon"), menu: [], faqs: [], now: new Date() });
    expect(salon).toContain("salon");
    expect(salon).toContain("# Services");
    expect(salon).toContain("APPOINTMENTS");
    expect(salon).not.toContain("PICKUP ORDERS");
    const store = buildSystemPrompt({ restaurant: as("online_store"), menu: [], faqs: [], now: new Date() });
    expect(store).toContain("cannot take orders or bookings");
    expect(store).not.toContain("create_reservation you need");
    const resto = buildSystemPrompt({ restaurant: as("restaurant"), menu: [], faqs: [], now: new Date() });
    expect(resto).toContain("TABLE RESERVATIONS");
    expect(resto).toContain("PICKUP ORDERS");
  });
});

describe("quick-add parser", () => {
  it("reads name and price lines", () => {
    const { items, bad } = parseItemLines("Classic Burger - 13.50\nSweet Tea: $3\nMac & Cheese | 5.5\n\nFries, 4", "Menu");
    expect(bad).toEqual([]);
    expect(items.map((i) => [i.name, i.price])).toEqual([["Classic Burger", 13.5], ["Sweet Tea", 3], ["Mac & Cheese", 5.5], ["Fries", 4]]);
  });
  it("reports lines it cannot read instead of guessing", () => {
    const { items, bad } = parseItemLines("Burger - 12\nNice shirt\nSoda - abc", "Menu");
    expect(items).toHaveLength(1);
    expect(bad).toEqual(["Nice shirt", "Soda - abc"]);
  });
  it("keeps dashes inside names", () => {
    const { items } = parseItemLines("T-Shirt - 20", "Products");
    expect(items[0]).toMatchObject({ name: "T-Shirt", price: 20, category: "Products" });
  });
});

describe("open 24 hours", () => {
  const hours = Object.fromEntries(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"].map((d) => [d, [{ open: "00:00", close: "00:00" }]]));
  it("is shown as 24 hours", () => expect(formatRanges([{ open: "00:00", close: "00:00" }])).toBe("Open 24 hours"));
  it("is open at any time of day", () => {
    for (const iso of ["2026-12-07T06:00:00Z", "2026-12-07T12:00:00Z", "2026-12-08T05:59:00Z"]) {
      expect(isOpenAt(hours, new Date(iso), "America/Chicago")).toBe(true);
    }
  });
});
