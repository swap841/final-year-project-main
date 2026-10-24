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
import { appendFileSync } from 'node:fs';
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
      try {
        const names = (req.headers.get('cookie') ?? '').split(';').map((c) => c.trim().split('=')[0]).filter(Boolean);
        const e = error as { name?: string; message?: string; code?: string; status?: number } | null;
        appendFileSync('auth-callback.log', JSON.stringify({
          at: new Date().toISOString(),
          name: e?.name ?? null,
          message: e?.message ?? null,
          code: e?.code ?? null,
          status: e?.status ?? null,
          hasUser: Boolean(data.user),
          base,
          verifierCookies: names.filter((n) => n.includes('code-verifier')),
          sbCookies: names.filter((n) => n.startsWith('sb-')),
        }) + '\n');
      } catch { /* ignore */ }
      return NextResponse.redirect(new URL('/login?error=exchange', base));
    }
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', data.user.id).eq('is_active', true);
    const names = (roles ?? []).map((r: { role: UserRole }) => r.role);
    return NextResponse.redirect(new URL(next ?? homeForRoles(names), base));
  } catch (err) {
    try {
      appendFileSync('auth-callback.log', JSON.stringify({ at: new Date().toISOString(), thrown: err instanceof Error ? `${err.name}: ${err.message}` : String(err) }) + '\n');
    } catch { /* ignore */ }
    return NextResponse.redirect(new URL('/login?error=server', base));
  }
}
