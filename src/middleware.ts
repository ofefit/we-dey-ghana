import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loadSupabasePublicConfig } from "@/shared/config/public-env";

const PROTECTED_PATHS = ["/dashboard", "/profile", "/admin", "/organization", "/jobs", "/applications"];

/**
 * Refreshes the Supabase session on each matching request and sends signed-out
 * visitors away from protected pages. Authorisation still happens in the database
 * through row-level security; this is only a convenience redirect.
 */
export async function middleware(request: NextRequest) {
  const { url, anonKey } = loadSupabasePublicConfig();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED_PATHS.some((path) =>
    request.nextUrl.pathname.startsWith(path),
  );

  if (!user && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/profile",
    "/profile/:path*",
    "/admin",
    "/admin/:path*",
    "/organization",
    "/organization/:path*",
    "/jobs",
    "/jobs/:path*",
    "/applications",
    "/login",
    "/signup",
  ],
};
