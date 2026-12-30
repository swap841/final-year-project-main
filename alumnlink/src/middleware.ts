/**
 * FILE: src/middleware.ts
 * PURPOSE: Every request — rate limit (per IP for anonymous, per USER for signed-in API traffic), refresh the Supabase
 *          session, protect private routes, role-gate folders, send unverified STUDENT/ALUMNI to onboarding.
 * TYPE: config
 * CALLED BY: Next.js runtime (all matched requests)
 * CALLS: lib/supabase/middleware → updateSession, lib/rate-limit → rateLimit/tooManyRequests, lib/constants → ROLE_GATES/homeForRoles,
 *        lib/mfa → hasAdminMfa, lib/csp → buildCsp
 * EXPORTS: middleware(req), config.matcher
 * CONTROL FLOW: 0. per-request CSP nonce → 1. rate-limit /auth/callback per IP → 2. public page (not /api) → pass, no session work
 *               → 3. updateSession (getClaims: local JWT verify when asymmetric keys; cookie refresh)
 *               → 3b. rate-limit /api/* (per USER id when signed in, else per IP) → 4. /api/* → pass
 *               → 5. no user? → /login?next= → 6. roles + verified (cached ≤ 60 s per user) → 7. MFA gate
 *               → 8. ROLE_GATES prefix check → 9. no roles → /onboarding/role-select → 10. member-only & !verified → /onboarding/pending
 *               → 11. pass
 * SIZE: medium
 */
import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { updateSession } from '@/lib/supabase/middleware';
import { LIMITS, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { ROLE_GATES, STAFF_ROLES, homeForRoles } from '@/lib/constants';
import { buildCsp } from '@/lib/csp';
import { ADMIN_ROLES, hasAdminMfa } from '@/lib/mfa';
import type { UserRole } from '@/types/database';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PUBLIC = [
  /^\/$/, /^\/login$/, /^\/invite\/[a-f0-9]+$/, /^\/directory$/, /^\/jobs$/, new RegExp(`^/jobs/${UUID}$`),
  /^\/events$/, new RegExp(`^/events/${UUID}$`), /^\/auth\//, /^\/api\//, /^\/manifest\.webmanifest$/,
  // SEO metadata routes + Google Search Console verification file — crawlers must reach them without a session.
  /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/opengraph-image$/, /^\/google[0-9a-f]+\.html$/,
  /^\/about$/, /^\/terms$/, /^\/privacy$/,
];
const ONBOARDING_OK = [/^\/onboarding\//, /^\/invite\//, /^\/settings\/account$/];

// Phase 3: roles + verified cached for at most 60 s per user (per instance). A revoked role can survive up
// to 60 s in this gate — the RLS policies and the server-side requireRole() still check the database.
const ROLE_CACHE_TTL_MS = 60_000;
const ROLE_CACHE_MAX = 5_000;
type RoleEntry = { roles: UserRole[]; verified: boolean; at: number };
const roleCache = new Map<string, RoleEntry>();

async function loadRoles(supabase: SupabaseClient, userId: string): Promise<RoleEntry> {
  const hit = roleCache.get(userId);
  if (hit && Date.now() - hit.at < ROLE_CACHE_TTL_MS) return hit;
  const [{ data }, { data: verified }] = await Promise.all([
    supabase.from('user_roles').select('role').eq('user_id', userId).eq('is_active', true),
    supabase.rpc('is_verified'),
  ]);
  const roles = Array.from(new Set((data ?? []).map((r: { role: UserRole }) => r.role)));
  const entry: RoleEntry = { roles, verified: verified === true, at: Date.now() };
  if (roleCache.size >= ROLE_CACHE_MAX && !roleCache.has(userId)) {
    const oldest = roleCache.keys().next().value;
    if (oldest) roleCache.delete(oldest);
  }
  roleCache.set(userId, entry);
  return entry;
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

  // AL-06: a fresh nonce per request; Next.js reads the CSP header on the request and stamps its scripts with it.
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCsp(nonce);
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set('x-nonce', nonce);
  reqHeaders.set('Content-Security-Policy', csp);

  if (path.startsWith('/auth/callback')) {
    const rl = await rateLimit(`auth:${ip}`, LIMITS.authCallback.limit, LIMITS.authCallback.windowMs, { durable: true });
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
  } else if (req.method === 'GET' && req.nextUrl.searchParams.has('code') && !path.startsWith('/api/')) {
    // Supabase falls back to the Site URL when redirectTo is not allow-listed; finish the sign-in anyway.
    const url = req.nextUrl.clone();
    url.pathname = '/auth/callback';
    return NextResponse.redirect(url);
  }

  const isApi = path.startsWith('/api/');

  // Phase 3: a public page (landing, login, directory, jobs, events, invite) needs no session — skipping
  // updateSession saves the auth round trip on the most-visited pages. /api/* is NOT skipped: its per-user
  // rate limit needs the user.
  if (!isApi && PUBLIC.some((r) => r.test(path))) {
    const res = NextResponse.next({ request: { headers: reqHeaders } });
    res.headers.set('Content-Security-Policy', csp);
    return res;
  }

  const session = await updateSession(req, reqHeaders);
  if (!session) {
    const res = NextResponse.next({ request: { headers: reqHeaders } });
    res.headers.set('Content-Security-Policy', csp);
    return res;
  }
  const { response, supabase, user } = session;
  response.headers.set('Content-Security-Policy', csp);

  // Phase 1: /api/* is limited AFTER the session is read — by USER id when signed in, by IP with a
  // high, configurable ceiling otherwise. One college NAT IP must not block 500 signed-in students.
  if (isApi) {
    const rl = user
      ? await rateLimit(`api:user:${user.id}`, LIMITS.apiUser.limit, LIMITS.apiUser.windowMs)
      : await rateLimit(`api:ip:${ip}`, LIMITS.apiIp.limit, LIMITS.apiIp.windowMs);
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
  }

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

  const { roles, verified } = await loadRoles(supabase, user.id);
  const isSuper = roles.includes('SUPER_ADMIN');

  // Phase 2 (AUD-03): when platform_settings.mfa_enforcement is true, an admin session must be aal2.
  // /mfa is the only page such a session may open (the server gate in requireRole and the RLS helpers
  // in migration 017 enforce the same rule).
  if (roles.some((r) => ADMIN_ROLES.includes(r)) && path !== '/mfa' && !(await hasAdminMfa(roles, supabase))) {
    return redirect('/mfa');
  }

  const gate = ROLE_GATES.find((g) => path === g.prefix || path.startsWith(`${g.prefix}/`));
  if (gate && !isSuper && !gate.roles.some((r) => roles.includes(r))) return redirect(roles.length ? homeForRoles(roles) : '/onboarding/role-select');

  if (ONBOARDING_OK.some((r) => r.test(path))) return response;
  if (roles.length === 0) return redirect('/onboarding/role-select');

  const memberOnly = !roles.some((r) => STAFF_ROLES.includes(r));
  if (memberOnly && !verified) return redirect('/onboarding/pending');
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|firebase-messaging-sw.js|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)'],
};
