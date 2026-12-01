import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { loadSupabasePublicConfig } from "@/shared/config/public-env";

/**
 * Supabase client bound to the current request's cookies, for use in server
 * components, server actions, and route handlers. Runs with the signed-in user's
 * permissions, so row-level security applies.
 */
export async function createSupabaseServerClient() {
  const { url, anonKey } = loadSupabasePublicConfig();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a server component, where cookies are read-only.
          // The middleware refreshes the session, so this can be ignored.
        }
      },
    },
  });
}
