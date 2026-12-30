import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const browserClients = new Map<boolean, SupabaseClient>();

export function getSupabaseBrowserClient(rememberSession = true): SupabaseClient | null {
  const existing = browserClients.get(rememberSession);
  if (existing) return existing;
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey || typeof window === "undefined") return null;

  const client = createClient(url, anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      storage: rememberSession ? window.localStorage : window.sessionStorage,
    },
  });
  browserClients.set(rememberSession, client);
  return client;
}
