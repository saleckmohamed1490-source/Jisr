import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";
import { runTool } from "@/lib/ai/tools";
import { safeEqual } from "@/lib/voice";
import { describeMoment, localParts } from "@/lib/ai/time";
import type { Restaurant } from "@/lib/types";

/**
 * Called by the ElevenLabs voice agent DURING a phone call, e.g.
 *   POST /api/voice/tools/create_reservation?restaurant=<id>
 *   header: x-voice-secret: <VOICE_TOOL_SECRET>
 *   body:   { conversation_id, ...tool arguments }
 * Uses exactly the same checks as the website chat (lib/ai/tools.ts).
 */
const ALLOWED = new Set(["create_reservation", "create_order", "request_callback", "get_current_time"]);

export async function POST(req: Request, ctx: RouteContext<"/api/voice/tools/[tool]">) {
  const { tool } = await ctx.params;
  const secret = process.env.VOICE_TOOL_SECRET?.trim();
  if (!secret || !safeEqual(req.headers.get("x-voice-secret") ?? "", secret)) {
    log.warn("voice.tool_unauthorized", { tool });
    return Response.json({ ok: false, message: "unauthorized" }, { status: 401 });
  }
  if (!ALLOWED.has(tool)) return Response.json({ ok: false, message: "unknown tool" }, { status: 404 });

  const restaurantId = new URL(req.url).searchParams.get("restaurant") ?? "";
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, message: "Bad JSON" }, { status: 400 });
  }
  const externalId = typeof body.conversation_id === "string" ? body.conversation_id.trim() : "";
  const { conversation_id: _ignored, ...args } = body;
  void _ignored;

  const db = supabaseAdmin();
  try {
    const { data: restaurant } = await db.from("restaurants").select("*").eq("id", restaurantId).maybeSingle<Restaurant>();
    if (!restaurant) return Response.json({ ok: false, message: "Restaurant not found" }, { status: 404 });

    if (tool === "get_current_time") {
      const now = new Date();
      return Response.json({
        ok: true,
        now: describeMoment(now, restaurant.timezone),
        today: localParts(now, restaurant.timezone).ymd,
        timezone: restaurant.timezone,
      });
    }

    // One conversation row per call (matched by the ElevenLabs conversation id).
    let conversationId: string | null = null;
    if (externalId) {
      const { data: existing } = await db
        .from("conversations")
        .select("id")
        .eq("channel", "phone")
        .eq("external_id", externalId)
        .eq("restaurant_id", restaurant.id)
        .maybeSingle<{ id: string }>();
      conversationId = existing?.id ?? null;
    }
    if (!conversationId) {
      const { data: created, error } = await db
        .from("conversations")
        .insert({ restaurant_id: restaurant.id, channel: "phone", external_id: externalId || null, intent: "question" })
        .select("id")
        .single<{ id: string }>();
      if (error || !created) throw error ?? new Error("could not create conversation");
      conversationId = created.id;
    }

    const result = await runTool({ db, restaurant, conversationId, now: () => new Date() }, tool, args);
    log.info("voice.tool_called", { tool, ok: result.ok, restaurantId: restaurant.id });
    return Response.json(result);
  } catch (err) {
    log.error("voice.tool_failed", err, { tool, restaurantId });
    return Response.json({ ok: false, message: "Something went wrong. Offer a callback from staff." }, { status: 200 });
  }
}
