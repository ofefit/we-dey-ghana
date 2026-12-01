import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/shared/supabase/server";

// Handles a per-request code from the email link, so it must never be pre-rendered.
export const dynamic = "force-dynamic";

/**
 * Landing point for the email confirmation link. Exchanges the one-time code
 * for a session, then sends the user to the dashboard. Failures go to the login
 * page with a generic message. The redirect targets are fixed paths, so this
 * cannot be used to send users to another site.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL("/dashboard", origin));
      }
      console.error("[auth] confirmation failed: code exchange rejected");
    } catch (err) {
      console.error(`[auth] confirmation failed: ${err instanceof Error ? err.name : "unknown"}`);
    }
  }

  return NextResponse.redirect(new URL("/login?error=verification", origin));
}
