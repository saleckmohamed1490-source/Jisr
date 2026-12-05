import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifyElevenLabsSignature, toTranscript, safeEqual } from "@/lib/voice";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { defaultOpeningHours } from "@/lib/hours";
import type { Restaurant } from "@/lib/types";

const SECRET = "whsec_test";
const sign = (body: string, t: number, secret = SECRET) =>
  `t=${t},v0=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;

describe("ElevenLabs webhook signature", () => {
  const body = JSON.stringify({ type: "post_call_transcription" });
  const now = 1_800_000_000;
  it("accepts a valid, fresh signature", () => {
    expect(verifyElevenLabsSignature(body, sign(body, now), SECRET, now)).toBe(true);
  });
  it("rejects tampered bodies, wrong secrets, missing headers and old signatures", () => {
    expect(verifyElevenLabsSignature(body + " ", sign(body, now), SECRET, now)).toBe(false);
    expect(verifyElevenLabsSignature(body, sign(body, now, "other"), SECRET, now)).toBe(false);
    expect(verifyElevenLabsSignature(body, null, SECRET, now)).toBe(false);
    expect(verifyElevenLabsSignature(body, "garbage", SECRET, now)).toBe(false);
    expect(verifyElevenLabsSignature(body, sign(body, now - 3600), SECRET, now)).toBe(false);
  });
  it("compares secrets safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("call transcript", () => {
  it("maps roles, drops empty tool turns and adds timestamps", () => {
    const t = toTranscript(
      [
        { role: "agent", message: "Thanks for calling!", time_in_call_secs: 0 },
        { role: "user", message: "  Table for two  ", time_in_call_secs: 4 },
        { role: "agent", message: null, time_in_call_secs: 6 },
        { role: "agent", message: "", time_in_call_secs: 7 },
      ],
      1_800_000_000,
    );
    expect(t).toEqual([
      { role: "assistant", text: "Thanks for calling!", at: new Date(1_800_000_000_000).toISOString() },
      { role: "customer", text: "Table for two", at: new Date(1_800_000_004_000).toISOString() },
    ]);
    expect(toTranscript(undefined)).toEqual([]);
  });
});

describe("voice prompt", () => {
  const r = {
    id: "r1", name: "Test Grill", timezone: "America/Chicago", opening_hours: defaultOpeningHours(),
    languages: ["English", "Spanish"], phone: null, address: null, cuisine: null,
  } as unknown as Restaurant;
  it("uses spoken style and ElevenLabs variables only for phone", () => {
    const phone = buildSystemPrompt({ restaurant: r, menu: [], faqs: [], now: new Date(), channel: "phone" });
    expect(phone).toContain("Everything you say is spoken aloud");
    expect(phone).toContain("{{system__caller_id}}");
    expect(phone).toContain("{{system__conversation_id}}");
    expect(phone).toContain("get_current_time");
    const chat = buildSystemPrompt({ restaurant: r, menu: [], faqs: [], now: new Date() });
    expect(chat).not.toContain("{{system__");
    expect(chat).toContain("website");
  });
});
