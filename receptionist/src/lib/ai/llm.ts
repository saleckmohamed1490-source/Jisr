import "server-only";
import { env } from "@/lib/env";
import { log } from "@/lib/logger";
import type { ChatFn } from "@/lib/ai/agent";

/**
 * Talks to any "OpenAI-compatible" chat API. By default that is OpenRouter,
 * which hosts Amazon Ergo, Claude and many others behind ONE key. To switch
 * models, change AI_MODEL in .env.local — no code changes.
 */
export const openRouterChat: ChatFn = async ({ messages, tools }) => {
  const res = await fetch(`${env.aiBaseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.aiApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.aiModel(),
      messages,
      tools,
      temperature: 0.3,
      max_tokens: 700,
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    log.error("ai.llm_http_error", { status: res.status, body: body.slice(0, 500) }, { model: env.aiModel() });
    throw new Error(`AI provider returned ${res.status}`);
  }
  const json = await res.json();
  const msg = json?.choices?.[0]?.message;
  if (!msg) {
    log.error("ai.llm_bad_response", json, { model: env.aiModel() });
    throw new Error("AI provider sent an empty answer");
  }
  return msg;
};
