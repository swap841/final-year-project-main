/**
 * FILE: src/middleware.ts
 * PURPOSE: Every request — rate limit sensitive paths and /api/* (AL-05), refresh Supabase session, protect private routes, role-gate folders,
 *          send unverified STUDENT/ALUMNI to onboarding.
 * TYPE: config
 * CALLED BY: Next.js runtime (all matched requests)
 * CALLS: lib/supabase/middleware → updateSession, lib/rate-limit → rateLimit/tooManyRequests, lib/constants → ROLE_GATES/homeForRoles
 * EXPORTS: middleware(req), config.matcher
 * CONTROL FLOW: 0. per-request CSP nonce → 1. rate-limit /api/* per IP → 2. rate-limit /auth/callback → 3. updateSession (refresh cookies) → 4. public? pass → 5. no user? → /login?next=
 *               → 5. load roles (RLS own) → 6. ROLE_GATES prefix check → 7. no roles → /onboarding/role-select
 *               → 8. member-only & !is_verified() → /onboarding/pending → 9. pass
 * SIZE: medium
 */
import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { LIMITS, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { ROLE_GATES, STAFF_ROLES, homeForRoles } from '@/lib/constants';
import { buildCsp } from '@/lib/csp';
import type { UserRole } from '@/types/database';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PUBLIC = [
  /^\/$/, /^\/login$/, /^\/invite\/[a-f0-9]+$/, /^\/directory$/, /^\/jobs$/, new RegExp(`^/jobs/${UUID}$`),
  /^\/events$/, new RegExp(`^/events/${UUID}$`), /^\/auth\//, /^\/api\//, /^\/manifest\.webmanifest$/,
];
const ONBOARDING_OK = [/^\/onboarding\//, /^\/invite\//, /^\/settings\/account$/];

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

  // AL-06: a fresh nonce per request; Next.js reads the CSP header on the request and stamps its scripts with it.
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCsp(nonce);
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set('x-nonce', nonce);
  reqHeaders.set('Content-Security-Policy', csp);

  if (path.startsWith('/api/')) {
    const rl = rateLimit(`api:${ip}`, LIMITS.api.limit, LIMITS.api.windowMs);
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
  }

  if (path.startsWith('/auth/callback')) {
    const rl = rateLimit(`auth:${ip}`, LIMITS.authCallback.limit, LIMITS.authCallback.windowMs);
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
  } else if (req.method === 'GET' && req.nextUrl.searchParams.has('code') && !path.startsWith('/api/')) {
    // Supabase falls back to the Site URL when redirectTo is not allow-listed; finish the sign-in anyway.
    const url = req.nextUrl.clone();
    url.pathname = '/auth/callback';
    return NextResponse.redirect(url);
  }

  const session = await updateSession(req, reqHeaders);
  if (!session) {
    const res = NextResponse.next({ request: { headers: reqHeaders } });
    res.headers.set('Content-Security-Policy', csp);
    return res;
  }
  const { response, supabase, user } = session;
  response.headers.set('Content-Security-Policy', csp);

  if (PUBLIC.some((r) => r.test(path))) return response;

  const redirect = (to: string) => {
    const url = req.nextUrl.clone();
    url.pathname = to;
    url.search = '';
    if (to === '/login') url.searchParams.set('next', path);
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    res.headers.set('Content-Security-Policy', csp);
    return res;
  };

  if (!user) return redirect('/login');

  const { data } = await supabase.from('user_roles').select('role').eq('user_id', user.id).eq('is_active', true);
  const roles = Array.from(new Set((data ?? []).map((r: { role: UserRole }) => r.role)));
  const isSuper = roles.includes('SUPER_ADMIN');

  const gate = ROLE_GATES.find((g) => path === g.prefix || path.startsWith(`${g.prefix}/`));
  if (gate && !isSuper && !gate.roles.some((r) => roles.includes(r))) return redirect(roles.length ? homeForRoles(roles) : '/onboarding/role-select');

  if (ONBOARDING_OK.some((r) => r.test(path))) return response;
  if (roles.length === 0) return redirect('/onboarding/role-select');

  const memberOnly = !roles.some((r) => STAFF_ROLES.includes(r));
  if (memberOnly) {
    const { data: verified } = await supabase.rpc('is_verified');
    if (verified !== true) return redirect('/onboarding/pending');
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|firebase-messaging-sw.js|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)'],
};
