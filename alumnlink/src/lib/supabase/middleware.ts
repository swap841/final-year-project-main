/**
 * FILE: src/lib/supabase/middleware.ts
 * PURPOSE: Builds a Supabase client inside middleware, refreshes the auth cookies and returns the signed-in user.
 * TYPE: lib
 * CALLED BY: src/middleware.ts → middleware
 * CALLS: @supabase/ssr → createServerClient, supabase.auth.getClaims (local JWT verify with asymmetric keys), lib/env
 * EXPORTS: updateSession(req, requestHeaders?): {response, supabase, user} | null (null when Supabase env is not configured)
 *          requestHeaders carries the per-request CSP + nonce set by middleware.ts
 * CONTROL FLOW: 1. create client over req/res cookies → 2. auth.getClaims() refreshes an expiring session and verifies the JWT
 *               (locally against the cached JWKS when the project uses asymmetric signing keys; a network call otherwise)
 *               → 3. return the response carrying the cookies
 * SIZE: small
 */
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { publicEnv } from '@/lib/env';

export type SessionUser = { id: string; email: string };

export async function updateSession(req: NextRequest, requestHeaders?: Headers): Promise<{ response: NextResponse; supabase: SupabaseClient; user: SessionUser | null } | null> {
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
  // Phase 3: getClaims verifies the JWT against the project's JWKS (cached) — no Auth round trip when the
  // project uses asymmetric signing keys. With a symmetric key it falls back to a server call like getUser().
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const user: SessionUser | null = !error && claims?.sub ? { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : '' } : null;
  return { response, supabase, user };
}
