/**
 * FILE: src/lib/supabase/middleware.ts
 * PURPOSE: Builds a Supabase client inside middleware and refreshes the auth session cookies.
 * TYPE: lib
 * CALLED BY: src/middleware.ts → middleware
 * CALLS: @supabase/ssr → createServerClient, lib/env
 * EXPORTS: updateSession(req, requestHeaders?): {response, supabase, user} | null (null when Supabase env is not configured)
 *          requestHeaders carries the per-request CSP + nonce set by middleware.ts
 * CONTROL FLOW: 1. create client over req/res cookies → 2. auth.getUser() refreshes tokens → 3. return response carrying cookies
 * SIZE: small
 */
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { publicEnv } from '@/lib/env';

export async function updateSession(req: NextRequest, requestHeaders?: Headers): Promise<{ response: NextResponse; supabase: SupabaseClient; user: User | null } | null> {
  if (!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey) return null;
  const headers = requestHeaders ?? new Headers(req.headers);
  let response = NextResponse.next({ request: { headers } });
  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(list) {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        response = NextResponse.next({ request: { headers } });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  return { response, supabase, user: data.user };
}
