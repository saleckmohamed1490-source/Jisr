import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { FALLBACK_REPLY, runAgent } from "@/lib/ai/agent";
import { openRouterChat } from "@/lib/ai/llm";
import { rateLimit } from "@/lib/ai/rate-limit";
import { CHAT_PLANS, type Faq, type MenuItem, type Restaurant, type TranscriptLine } from "@/lib/types";

export const maxDuration = 60;

const MAX_CUSTOMER_MESSAGES = 60;

// The widget lives on the restaurant's OWN website, so browsers from any site may call this.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const bodySchema = z.object({
  slug: z.string().trim().min(1).max(80),
  message: z.string().trim().min(1, "Type a message first.").max(1000, "That message is too long."),
  conversationId: z.string().uuid().optional(),
});

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: CORS });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!rateLimit(`chat:${ip}`, 20, 60_000)) {
    return json({ error: "You're sending messages very fast. Please wait a moment." }, 429);
  }

  let parsed;
  try {
    parsed = bodySchema.safeParse(await req.json());
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  if (!parsed.success) return json({ error: parsed.error.issues[0].message }, 400);
  const { slug, message, conversationId } = parsed.data;

  const db = supabaseAdmin();
  try {
    const { data: restaurant } = await db.from("restaurants").select("*").eq("slug", slug).maybeSingle<Restaurant>();
    if (!restaurant) return json({ error: "Restaurant not found." }, 404);

    const trialOver =
      restaurant.status === "trial" && restaurant.trial_ends_at && new Date(restaurant.trial_ends_at) < new Date();
    if (restaurant.status === "paused" || trialOver || !CHAT_PLANS.includes(restaurant.plan)) {
      log.warn("chat.unavailable", { restaurantId: restaurant.id, status: restaurant.status, plan: restaurant.plan });
      return json({ error: "Chat is not available right now. Please call the restaurant." }, 403);
    }

    // Load (or start) the conversation. The id is checked against THIS restaurant.
    type Convo = { id: string; transcript: TranscriptLine[] };
    let convo: Convo | null = null;
    if (conversationId) {
      const { data } = await db
        .from("conversations")
        .select("id, transcript")
        .eq("id", conversationId)
        .eq("restaurant_id", restaurant.id)
        .eq("channel", "web_chat")
        .maybeSingle<Convo>();
      convo = data;
    }
    if (!convo) {
      const { data, error } = await db
        .from("conversations")
        .insert({
          restaurant_id: restaurant.id,
          channel: "web_chat",
          intent: "question",
          summary: message.slice(0, 140),
          transcript: [],
        })
        .select("id, transcript")
        .single<Convo>();
      if (error || !data) throw error ?? new Error("could not create conversation");
      convo = data;
    }

    const transcript = [...(convo.transcript ?? [])];
    if (transcript.filter((l) => l.role === "customer").length >= MAX_CUSTOMER_MESSAGES) {
      return json({ error: "This chat is full. Please call the restaurant.", conversationId: convo.id }, 429);
    }

    transcript.push({ role: "customer", text: message, at: new Date().toISOString() });
    await db.from("conversations").update({ transcript }).eq("id", convo.id);

    let reply = FALLBACK_REPLY;
    let failed = false;
    try {
      const [menu, faqs] = await Promise.all([
        db.from("menu_items").select("*").eq("restaurant_id", restaurant.id).order("category").order("sort_order"),
        db.from("faqs").select("*").eq("restaurant_id", restaurant.id).order("sort_order"),
      ]);
      const result = await runAgent({
        chat: openRouterChat,
        systemPrompt: buildSystemPrompt({
          restaurant,
          menu: (menu.data ?? []) as MenuItem[],
          faqs: (faqs.data ?? []) as Faq[],
          now: new Date(),
        }),
        history: transcript,
        ctx: { db, restaurant, conversationId: convo.id, now: () => new Date() },
      });
      reply = result.reply;
    } catch (err) {
      failed = true;
      log.error("chat.ai_failed", err, { restaurantId: restaurant.id, conversationId: convo.id });
    }

    transcript.push({ role: "assistant", text: reply, at: new Date().toISOString() });
    await db
      .from("conversations")
      .update({ transcript, ...(failed ? { needs_attention: true } : {}) })
      .eq("id", convo.id);

    return json({ reply, conversationId: convo.id });
  } catch (err) {
    log.error("chat.failed", err, { slug });
    return json({ error: "Something went wrong. Please call the restaurant." }, 500);
  }
}
