import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";
import { toTranscript, verifyElevenLabsSignature } from "@/lib/voice";

/**
 * ElevenLabs "post-call" webhook: after each phone call it sends the full
 * transcript and an AI summary. We save it as a conversation in the dashboard.
 * Signed with ELEVENLABS_WEBHOOK_SECRET (HMAC) so nobody else can post here.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.ELEVENLABS_WEBHOOK_SECRET?.trim() ?? "";
  if (!verifyElevenLabsSignature(raw, req.headers.get("elevenlabs-signature"), secret)) {
    log.warn("voice.webhook_bad_signature");
    return new Response("invalid signature", { status: 401 });
  }

  let event: {
    type?: string;
    data?: {
      agent_id?: string;
      conversation_id?: string;
      transcript?: { role?: string; message?: string | null; time_in_call_secs?: number }[];
      analysis?: { transcript_summary?: string; call_successful?: string };
      metadata?: { start_time_unix_secs?: number; phone_call?: { external_number?: string } };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  if (event.type !== "post_call_transcription" || !event.data?.agent_id || !event.data.conversation_id) {
    return new Response("ignored", { status: 200 });
  }
  const d = event.data;
  const db = supabaseAdmin();
  try {
    const { data: restaurant } = await db
      .from("restaurants")
      .select("id")
      .eq("voice_agent_id", d.agent_id)
      .maybeSingle<{ id: string }>();
    if (!restaurant) {
      log.warn("voice.webhook_unknown_agent", { agentId: d.agent_id });
      return new Response("unknown agent", { status: 200 }); // 200 so ElevenLabs does not retry forever
    }

    const transcript = toTranscript(d.transcript, d.metadata?.start_time_unix_secs);
    const callerPhone = d.metadata?.phone_call?.external_number ?? null;
    const summary = d.analysis?.transcript_summary?.trim() || transcript.find((l) => l.role === "customer")?.text || null;

    const { data: existing } = await db
      .from("conversations")
      .select("id, customer_phone, summary, needs_attention")
      .eq("channel", "phone")
      .eq("external_id", d.conversation_id)
      .eq("restaurant_id", restaurant.id)
      .maybeSingle<{ id: string; customer_phone: string | null; summary: string | null; needs_attention: boolean }>();

    if (existing) {
      // A tool already created the row during the call: keep its data (e.g. the call-back reason).
      await db
        .from("conversations")
        .update({
          transcript,
          customer_phone: existing.customer_phone ?? callerPhone,
          summary: existing.needs_attention && existing.summary ? existing.summary : summary,
        })
        .eq("id", existing.id);
    } else {
      await db.from("conversations").insert({
        restaurant_id: restaurant.id,
        channel: "phone",
        external_id: d.conversation_id,
        transcript,
        summary,
        customer_phone: callerPhone,
        intent: "question",
      });
    }
    log.info("voice.call_saved", { restaurantId: restaurant.id, lines: transcript.length });
    return new Response("ok", { status: 200 });
  } catch (err) {
    log.error("voice.webhook_failed", err, { agentId: d.agent_id });
    return new Response("error", { status: 500 }); // ElevenLabs will retry
  }
}
