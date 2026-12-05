import { createHmac, timingSafeEqual } from "node:crypto";
import type { TranscriptLine } from "@/lib/types";

/**
 * Helpers for ElevenLabs (phone). Kept free of Next.js / Supabase imports so
 * they are easy to unit test.
 */

/** Constant-time string compare (avoids leaking secrets through timing). */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Checks the "ElevenLabs-Signature: t=<unix>,v0=<hex hmac>" header.
 * The HMAC is SHA-256 over "<t>.<raw body>" with the webhook secret.
 * Rejects signatures older than 30 minutes (replay protection).
 */
export function verifyElevenLabsSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const sig = parts.v0;
  if (!t || !sig) return false;
  if (Math.abs(nowSec - t) > 30 * 60) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return safeEqual(expected, sig);
}

type ElevenTurn = { role?: string; message?: string | null; time_in_call_secs?: number };

/** ElevenLabs transcript -> our transcript format (skips empty tool-only turns). */
export function toTranscript(turns: ElevenTurn[] | undefined, startedAtSec?: number): TranscriptLine[] {
  return (turns ?? [])
    .filter((t) => typeof t.message === "string" && t.message.trim() !== "")
    .map((t) => ({
      role: t.role === "user" ? ("customer" as const) : ("assistant" as const),
      text: t.message!.trim(),
      ...(startedAtSec && typeof t.time_in_call_secs === "number"
        ? { at: new Date((startedAtSec + t.time_in_call_secs) * 1000).toISOString() }
        : {}),
    }));
}
