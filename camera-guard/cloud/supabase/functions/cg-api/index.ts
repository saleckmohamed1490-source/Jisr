import postgres from "npm:postgres@3.4.4";
import { createClient } from "npm:@supabase/supabase-js@2";
import { handle } from "./handler.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 3, prepare: false, idle_timeout: 20, connect_timeout: 10 });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const BUCKET = "cg-alert-images";

const storage = {
  async upload(path: string, bytes: Uint8Array) {
    const { error } = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    if (error) throw error;
  },
  async remove(paths: string[]) {
    if (paths.length) await sb.storage.from(BUCKET).remove(paths);
  },
  async signedUrls(paths: string[], secs: number) {
    const out: Record<string, string> = {};
    if (!paths.length) return out;
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(paths, secs);
    if (error) throw error;
    for (const x of data ?? []) if (x.path && x.signedUrl) out[x.path] = x.signedUrl;
    return out;
  },
};

Deno.serve((req) => handle(req, { sql, storage, inviteCode: Deno.env.get("CG_INVITE_CODE") ?? "" }));
