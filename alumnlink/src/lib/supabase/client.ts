/**
 * FILE: src/lib/supabase/client.ts
 * PURPOSE: Browser Supabase client (anon key + cookie session) — singleton.
 * TYPE: lib
 * CALLED BY: client components (LoginButton, ChatWindow, NotificationBell, VerifyForm, hooks/useRealtime, PendingWatcher)
 * CALLS: @supabase/ssr → createBrowserClient, lib/env
 * EXPORTS: createClient(): SupabaseClient
 * CONTROL FLOW: 1. first call builds client → 2. subsequent calls reuse it
 * SIZE: small
 */
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { publicEnv, requireEnv } from '@/lib/env';

let browserClient: SupabaseClient | null = null;

export function createClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = createBrowserClient(
      requireEnv(publicEnv.supabaseUrl, 'NEXT_PUBLIC_SUPABASE_URL'),
      requireEnv(publicEnv.supabaseAnonKey, 'NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    );
  }
  return browserClient;
}
