/**
 * FILE: src/lib/rate-limit.ts
 * PURPOSE: In-memory sliding-window rate limiter + 429 response helper. The IP-based limits are
 *          env-configurable because a whole college can sit behind one NAT IP (Phase 1).
 * TYPE: lib
 * CALLED BY: middleware.ts (/api/* and /auth/callback), app/api/invites/create, app/api/payments/*, app/api/fcm/register, lib/actions/messages.ts
 * CALLS: none
 * EXPORTS: rateLimit(key, limit, windowMs): {ok, retryAfter}; tooManyRequests(retryAfter): Response; LIMITS
 * CONTROL FLOW: 1. drop timestamps older than window → 2. if count ≥ limit return retryAfter → 3. else record hit
 * SIZE: small
 * NOTE: LIMITS is evaluated once at module load. In middleware (Edge runtime) the values are inlined
 *       at build time, so changing one of the RATE_LIMIT_* variables needs a redeploy.
 */
const buckets = new Map<string, number[]>();
const MAX_KEYS = 50_000;

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export const LIMITS = {
  // Per-IP limits: high by default, because 500 students can share one college Wi-Fi IP.
  apiIp: { limit: envInt('RATE_LIMIT_API_IP_PER_MIN', 600), windowMs: 60_000 },
  authCallback: { limit: envInt('RATE_LIMIT_AUTH_IP_PER_MIN', 300), windowMs: 60_000 },
  // Per-USER limits: the real protection for signed-in traffic.
  apiUser: { limit: envInt('RATE_LIMIT_API_USER_PER_MIN', 120), windowMs: 60_000 },
  invites: { limit: 10, windowMs: 3_600_000 },
  messages: { limit: 60, windowMs: 60_000 },
  payments: { limit: 10, windowMs: 60_000 },
  fcm: { limit: 20, windowMs: 60_000 },
} as const;

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - hits[0])) / 1000) };
  }
  hits.push(now);
  if (buckets.size > MAX_KEYS) buckets.clear();
  buckets.set(key, hits);
  return { ok: true, retryAfter: 0 };
}

export function tooManyRequests(retryAfter: number): Response {
  return new Response(JSON.stringify({ error: 'Too many requests. Please slow down.' }), {
    status: 429,
    headers: { 'Content-Type': 'application/json', 'Retry-After': String(retryAfter) },
  });
}
