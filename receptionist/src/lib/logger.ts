/**
 * Tiny logger. Every line is JSON so it is easy to search in Vercel logs.
 * Usage: log.error("menu.save_failed", err, { restaurantId })
 */
type Extra = Record<string, unknown>;

function serializeError(err: unknown) {
  if (err instanceof Error) return { message: err.message, stack: err.stack };
  if (err && typeof err === "object") return err; // Supabase errors are plain objects
  return { message: String(err) };
}

export const log = {
  info(event: string, extra: Extra = {}) {
    console.log(JSON.stringify({ level: "info", event, ...extra, at: new Date().toISOString() }));
  },
  warn(event: string, extra: Extra = {}) {
    console.warn(JSON.stringify({ level: "warn", event, ...extra, at: new Date().toISOString() }));
  },
  error(event: string, err: unknown, extra: Extra = {}) {
    console.error(
      JSON.stringify({ level: "error", event, error: serializeError(err), ...extra, at: new Date().toISOString() }),
    );
  },
};
