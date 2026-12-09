import "server-only";
import { createClient } from "@supabase/supabase-js";
import { loadConfig } from "@/shared/config/env";
import { loadSupabasePublicConfig } from "@/shared/config/public-env";

/**
 * Server-only client with full database access, used to look up who should receive
 * a notification. It is never returned to the browser, and its results are never
 * sent to the browser. Returns null when the service-role key is not configured.
 */
export function createSupabaseAdminClient() {
  const serviceKey = loadConfig().SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return null;

  const { url } = loadSupabasePublicConfig();
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
