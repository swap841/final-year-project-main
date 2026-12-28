/**
 * FILE: src/lib/rate-limit.ts
 * PURPOSE: In-memory sliding-window rate limiter (single Render instance) + 429 response helper.
 * TYPE: lib
 * CALLED BY: middleware.ts (/api/* and /auth/callback), app/api/invites/create, app/api/payments/*, app/api/fcm/register, lib/actions/messages.ts
 * CALLS: none
 * EXPORTS: rateLimit(key, limit, windowMs): {ok, retryAfter}; tooManyRequests(retryAfter): Response; LIMITS
 * CONTROL FLOW: 1. drop timestamps older than window → 2. if count ≥ limit return retryAfter → 3. else record hit
 * SIZE: small
 */
const buckets = new Map<string, number[]>();
const MAX_KEYS = 50_000;

export const LIMITS = {
  api: { limit: 120, windowMs: 60_000 },
  authCallback: { limit: 20, windowMs: 60_000 },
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
