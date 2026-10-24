/**
 * FILE: src/lib/supabase/server.ts
 * PURPOSE: Server Supabase client bound to the request cookies (RLS applies as the logged-in user).
 * TYPE: lib
 * CALLED BY: server components, server actions (lib/actions/*), API routes, lib/permissions.ts
 * CALLS: @supabase/ssr → createServerClient, next/headers → cookies, lib/env
 * EXPORTS: createClient(): Promise<SupabaseClient>; createAnonClient(): cookie-less anon client for public cached reads
 * CONTROL FLOW: 1. read cookies → 2. build client → 3. setAll writes refreshed tokens (ignored inside RSC)
 * SIZE: small
 */
import { createServerClient } from '@supabase/ssr';
import { createClient as createPlainClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { publicEnv, requireEnv } from '@/lib/env';

export async function createClient(): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(
    requireEnv(publicEnv.supabaseUrl, 'NEXT_PUBLIC_SUPABASE_URL'),
    requireEnv(publicEnv.supabaseAnonKey, 'NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    {
      cookies: {
        getAll() {
          return store.getAll();
        },
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // called from a Server Component; middleware refreshes the session instead
          }
        },
      },
    },
  );
}

export function createAnonClient(): SupabaseClient {
  return createPlainClient(
    requireEnv(publicEnv.supabaseUrl, 'NEXT_PUBLIC_SUPABASE_URL'),
    requireEnv(publicEnv.supabaseAnonKey, 'NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    { auth: { persistSession: false } },
  );
}
