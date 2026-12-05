import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Runs before /admin and /dashboard pages:
 *  1. refreshes the Supabase login cookie so users stay logged in
 *  2. sends logged-out visitors to /login
 * The real permission checks happen again in lib/auth.ts (never trust only this).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Setup not finished: show a clear page instead of crashing.
  if (!process.env.SUPABASE_SECRET_KEY?.trim()) {
    const setup = request.nextUrl.clone();
    setup.pathname = "/setup-incomplete";
    setup.search = "";
    return NextResponse.rewrite(setup);
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error(JSON.stringify({ level: "error", event: "proxy.missing_supabase_env" }));
    return response; // pages will show the clear "missing env" error
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    login.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/dashboard/:path*", "/onboarding"],
};
