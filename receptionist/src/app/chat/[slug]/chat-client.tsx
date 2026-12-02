"use client";

import { useEffect, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";

type Msg = { role: "customer" | "assistant"; text: string };

export function ChatClient({ slug, name }: { slug: string; name: string }) {
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", text: `Hi! Welcome to ${name}. I can answer questions, take a reservation or a pickup order. How can I help?` },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "customer", text }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, message: text, conversationId }),
      });
      const data = await res.json();
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages((m) => [...m, { role: "assistant", text: data.reply ?? data.error ?? "Something went wrong." }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: "Connection problem. Please try again." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-white">
      <header className="flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white">
        <span className="flex size-9 items-center justify-center rounded-full bg-white/20 font-semibold">
          {name[0]?.toUpperCase()}
        </span>
        <div>
          <p className="text-sm font-semibold leading-tight">{name}</p>
          <p className="text-xs text-white/80">Virtual receptionist · usually replies instantly</p>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto bg-zinc-50 px-4 py-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "customer" ? "justify-end" : "justify-start"}`}>
            <p
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${
                m.role === "customer"
                  ? "rounded-br-md bg-indigo-600 text-white"
                  : "rounded-bl-md bg-white text-zinc-800 shadow-sm ring-1 ring-zinc-200"
              }`}
            >
              {m.text}
            </p>
          </div>
        ))}
        {busy ? (
          <div className="flex justify-start">
            <p className="rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-sm text-zinc-400 shadow-sm ring-1 ring-zinc-200">
              Typing…
            </p>
          </div>
        ) : null}
        <div ref={bottom} />
      </div>

      <form onSubmit={send} className="flex gap-2 border-t border-zinc-200 bg-white p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          placeholder="Type your message…"
          aria-label="Message"
          className="h-10 flex-1 rounded-full border border-zinc-300 px-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send"
          className="flex size-10 items-center justify-center rounded-full bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <SendHorizontal className="size-4" />
        </button>
      </form>
    </div>
  );
}
