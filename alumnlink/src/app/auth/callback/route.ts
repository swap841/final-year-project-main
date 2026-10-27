/**
 * FILE: src/app/auth/callback/route.ts
 * PURPOSE: OAuth callback — exchanges the code for a session, then redirects by role (or to ?next= if safe).
 * TYPE: api-route
 * CALLED BY: Supabase Auth redirect after Google consent (rate-limited 20/min/IP in middleware.ts)
 * CALLS: lib/supabase/server → createClient (exchangeCodeForSession, user_roles select), lib/constants → homeForRoles, lib/utils → safeNextPath
 * EXPORTS: GET(req)
 * CONTROL FLOW: 1. code → session cookie → (DB trigger already created public.users + attached pending invite)
 *               2. load roles → 3. next? → else ROLE_HOME / onboarding
 * SIZE: small
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { homeForRoles } from '@/lib/constants';
import { safeNextPath } from '@/lib/utils';
import { resolveAppUrl } from '@/lib/env';
import type { UserRole } from '@/types/database';

export async function GET(req: NextRequest) {
  const base = resolveAppUrl(req.headers);
  const code = req.nextUrl.searchParams.get('code');
  const next = safeNextPath(req.nextUrl.searchParams.get('next'));
  if (!code) return NextResponse.redirect(new URL('/login?error=missing_code', base));
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      const e = error as { name?: string; message?: string; code?: string; status?: number } | null;
      // Vercel logs these lines (the old appendFileSync was a no-op on a read-only filesystem).
      console.error('[auth/callback] exchange failed', { name: e?.name ?? null, message: e?.message ?? null, code: e?.code ?? null, status: e?.status ?? null, base });
      const res = NextResponse.redirect(new URL('/login?error=exchange', base));
      // A failed exchange leaves a stale PKCE verifier cookie behind; drop it so the retry starts clean.
      for (const c of req.cookies.getAll()) {
        if (c.name.includes('code-verifier')) res.cookies.delete(c.name);
      }
      return res;
    }
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', data.user.id).eq('is_active', true);
    const names = (roles ?? []).map((r: { role: UserRole }) => r.role);
    return NextResponse.redirect(new URL(next ?? homeForRoles(names), base));
  } catch (err) {
    console.error('[auth/callback] threw', err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    return NextResponse.redirect(new URL('/login?error=server', base));
  }
}
