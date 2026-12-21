import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createMiddleware } from "@tanstack/react-start";

import type { Database } from "@/integrations/supabase/types";

let client: SupabaseClient<Database> | null = null;

function readConfig(): { url: string; key: string } {
  const url = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").trim();
  const key = String(
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
      import.meta.env["VITE_SUPABASE_ANON_KEY"] ??
      "",
  ).trim();
  if (!url || !key) {
    throw new Error(
      "Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY environment variables.",
    );
  }
  return { url, key };
}

export function hasAdminAuthConfig(): boolean {
  const url = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").trim();
  const key = String(
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
      import.meta.env["VITE_SUPABASE_ANON_KEY"] ??
      "",
  ).trim();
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
