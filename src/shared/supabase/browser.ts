import { createBrowserClient } from "@supabase/ssr";
import { loadSupabasePublicConfig } from "@/shared/config/public-env";

/**
 * Supabase client for code that runs in the browser. It uses only the public
 * URL and publishable key. Never add the service-role key to this file.
 */
export function createSupabaseBrowserClient() {
  const { url, anonKey } = loadSupabasePublicConfig();
  return createBrowserClient(url, anonKey);
}
