import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createMiddleware } from "@tanstack/react-start";

import type { Database } from "@/integrations/supabase/types";

const ACTIVE_SUPABASE_URL = "https://mfpxjendfpkkqpbomwtk.supabase.co";
const ACTIVE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_6LLgXlhlR_sjmk7xUE87OQ_SpDoeoqY";
const LEGACY_LOVABLE_REF = "hvznkoezpmzbybqmytgi";

let client: SupabaseClient<Database> | null = null;

function readConfig(): { url: string; key: string } {
  const envUrl = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").trim();
  const envKey = String(
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
      import.meta.env["VITE_SUPABASE_ANON_KEY"] ??
      "",
  ).trim();

  // Ignore the legacy Lovable Cloud ref if it is still baked in from the root .env file.
  const useEnv = Boolean(envUrl && envKey && !envUrl.includes(LEGACY_LOVABLE_REF));
  return {
    url: useEnv ? envUrl : ACTIVE_SUPABASE_URL,
    key: useEnv ? envKey : ACTIVE_SUPABASE_PUBLISHABLE_KEY,
  };
}

export function hasAdminAuthConfig(): boolean {
  const { url, key } = readConfig();
  return Boolean(url && key);
}

export function getAdminAuthClient(): SupabaseClient<Database> {
  if (client) return client;
  const { url, key } = readConfig();
  client = createClient<Database>(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: "naodena-admin-auth",
    },
  });
  return client;
}

/**
 * Client middleware for server functions that attaches the Supabase Auth
 * access token (when signed in on /admin) as a Bearer token.
 */
export const attachAdminAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    let token: string | undefined;
    if (typeof window !== "undefined" && hasAdminAuthConfig()) {
      try {
        const { data } = await getAdminAuthClient().auth.getSession();
        token = data.session?.access_token;
      } catch {
        token = undefined;
      }
    }
    return next({
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
);
