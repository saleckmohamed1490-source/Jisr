import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ChatClient } from "./chat-client";

export const metadata = { title: "Chat" };

/** The chat window itself. The widget shows this page inside a floating bubble. */
export default async function ChatPage({ params }: PageProps<"/chat/[slug]">) {
  const { slug } = await params;
  const { data } = await supabaseAdmin().from("restaurants").select("name, cuisine").eq("slug", slug).maybeSingle();
  if (!data) notFound();
  return <ChatClient slug={slug} name={data.name} />;
}
