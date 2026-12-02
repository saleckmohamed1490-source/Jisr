import "server-only";

/**
 * Reads a required environment variable and fails with a clear message
 * if it is missing. These are all SERVER-ONLY: none start with NEXT_PUBLIC_,
 * so Next.js never sends them to the browser.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(
      `Missing environment variable ${name}. Add it to .env.local (see .env.example).`,
    );
  }
  return value.trim();
}

export const env = {
  supabaseUrl: () => required("SUPABASE_URL"),
  supabasePublishableKey: () => required("SUPABASE_PUBLISHABLE_KEY"),
  supabaseSecretKey: () => required("SUPABASE_SECRET_KEY"),
  /** Comma-separated list of emails that get the admin (founder) area. */
  adminEmails: (): string[] =>
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  /** Phase 2: AI model access (OpenRouter by default). */
  aiApiKey: () => required("OPENROUTER_API_KEY"),
  aiModel: () => required("AI_MODEL"),
  aiBaseUrl: () => (process.env.AI_BASE_URL?.trim() || "https://openrouter.ai/api/v1").replace(/\/$/, ""),
  appUrl: () => (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/$/, ""),
};
