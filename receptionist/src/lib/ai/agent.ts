import { log } from "@/lib/logger";
import { TOOL_DEFINITIONS, runTool, toolsFor, type ToolContext } from "@/lib/ai/tools";
import type { TranscriptLine } from "@/lib/types";

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

/** One request to the AI model. Injected so tests can use a fake model. */
export type ChatFn = (input: {
  messages: ChatMessage[];
  tools: typeof TOOL_DEFINITIONS;
}) => Promise<{ content: string | null; tool_calls?: ToolCall[] }>;

const MAX_TOOL_ROUNDS = 5;
const HISTORY_LINES = 30;
export const FALLBACK_REPLY =
  "Sorry, I'm having trouble right now. Please call us directly and we'll be happy to help.";

/** Our stored transcript -> messages the model understands. */
export function transcriptToMessages(transcript: TranscriptLine[]): ChatMessage[] {
  return transcript.slice(-HISTORY_LINES).map((l) =>
    l.role === "customer"
      ? { role: "user" as const, content: l.text }
      : { role: "assistant" as const, content: l.text },
  );
}

/**
 * Runs one customer turn: asks the model, runs any tools it requests, and
 * repeats until it answers in words. Returns the reply text.
 */
export async function runAgent(input: {
  chat: ChatFn;
  systemPrompt: string;
  history: TranscriptLine[]; // already includes the newest customer message
  ctx: ToolContext;
}): Promise<{ reply: string; toolsUsed: string[] }> {
  const messages: ChatMessage[] = [
    { role: "system", content: input.systemPrompt },
    ...transcriptToMessages(input.history),
  ];
  const toolsUsed: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const msg = await input.chat({ messages, tools: toolsFor(input.ctx.restaurant) });

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      const text = (msg.content ?? "").trim();
      return { reply: text || FALLBACK_REPLY, toolsUsed };
    }

    messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
    for (const call of msg.tool_calls) {
      let args: unknown = {};
      try {
        args = call.function.arguments ? JSON.parse(call.function.arguments) : {};
      } catch {
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ ok: false, message: "Arguments were not valid JSON. Try again." }),
        });
        continue;
      }
      toolsUsed.push(call.function.name);
      const result = await runTool(input.ctx, call.function.name, args);
      log.info("ai.tool_called", {
        tool: call.function.name,
        ok: result.ok,
        restaurantId: input.ctx.restaurant.id,
        conversationId: input.ctx.conversationId,
      });
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }

  log.warn("ai.too_many_tool_rounds", { conversationId: input.ctx.conversationId });
  return { reply: FALLBACK_REPLY, toolsUsed };
}
