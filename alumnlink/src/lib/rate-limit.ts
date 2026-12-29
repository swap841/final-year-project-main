/**
 * FILE: src/lib/rate-limit.ts
 * PURPOSE: Rate limiting behind one small interface with two stores — in-memory (always) and Upstash Redis
 *          (used for the sensitive buckets when UPSTASH_REDIS_REST_URL + _TOKEN are set, with a memory fallback).
 * TYPE: lib
 * CALLED BY: middleware.ts (/api/* and /auth/callback), app/api/invites/create, app/api/payments/*, app/api/fcm/register,
 *            lib/actions/social.ts, lib/actions/feed.ts, lib/actions/mentorship.ts
 * CALLS: Upstash REST /pipeline (fetch) when configured
 * EXPORTS: rateLimit(key, limit, windowMs, {durable?}): Promise<{ok, retryAfter}>; tooManyRequests(retryAfter); LIMITS
 * CONTROL FLOW: 1. durable + Redis configured → Redis INCR/PEXPIRE in one pipeline (1.5 s timeout)
 *               → on any error fall back to the in-memory store → 2. drop timestamps older than window
 *               → 3. if count ≥ limit return retryAfter → 4. else record hit
 * SIZE: medium
 * NOTE: LIMITS is evaluated once at module load. In middleware (Edge runtime) the values are inlined at build
 *       time, so changing one of the RATE_LIMIT_* variables needs a redeploy.
 */
export type RateLimitVerdict = { ok: boolean; retryAfter: number };

export interface RateLimitStore {
  hit(key: string, limit: number, windowMs: number): Promise<RateLimitVerdict>;
}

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

// ---------------------------------------------------------------------------
// Store 1: in-memory sliding window (per instance). Always available.
// ---------------------------------------------------------------------------
const buckets = new Map<string, number[]>();
const MAX_KEYS = 50_000;

const memoryStore: RateLimitStore = {
  async hit(key, limit, windowMs) {
    const now = Date.now();
    const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (hits.length >= limit) {
      buckets.set(key, hits);
      return { ok: false, retryAfter: Math.ceil((windowMs - (now - hits[0])) / 1000) };
    }
    hits.push(now);
    // Evict the oldest bucket at the cap instead of clearing every bucket (a global reset let an
    // attacker who could mint many keys wipe all the limits at once).
    if (buckets.size >= MAX_KEYS && !buckets.has(key)) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }
    buckets.set(key, hits);
    return { ok: true, retryAfter: 0 };
  },
};

// ---------------------------------------------------------------------------
// Store 2: Upstash Redis (REST) — fixed window per bucket, shared by every instance.
// Free tier: 500K commands/month, 250 MB, 10 GB bandwidth (upstash.com/pricing/redis).
// Each durable check costs 2 commands (INCR + PEXPIRE) in one pipeline.
// ---------------------------------------------------------------------------
const REDIS_TIMEOUT_MS = 1_500;

function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

const redisStore: RateLimitStore = {
  async hit(key, limit, windowMs) {
    const cfg = redisConfig();
    if (!cfg) throw new Error('redis not configured');
    const now = Date.now();
    const windowIndex = Math.floor(now / windowMs);
    const bucket = `rl:${key}:${windowIndex}`;
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([['INCR', bucket], ['PEXPIRE', bucket, String(windowMs)]]),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`upstash ${res.status}`);
    const data = (await res.json()) as { result?: number }[];
    const count = Number(data?.[0]?.result ?? NaN);
    if (!Number.isFinite(count) || count <= 0) throw new Error('upstash bad response');
    if (count > limit) {
      const windowEnd = (windowIndex + 1) * windowMs;
      return { ok: false, retryAfter: Math.max(1, Math.ceil((windowEnd - now) / 1000)) };
    }
    return { ok: true, retryAfter: 0 };
  },
};

/**
 * Check one bucket. `durable: true` sends the check to Redis when it is configured (the sensitive
 * buckets: invites, payments, messages, fcm, the auth callback); every other bucket stays in memory
 * so the free Redis quota is not spent on high-volume per-request caps. Any Redis error → memory.
 */
export async function rateLimit(key: string, limit: number, windowMs: number, opts: { durable?: boolean } = {}): Promise<RateLimitVerdict> {
  if (opts.durable && redisConfig()) {
    try {
      return await redisStore.hit(key, limit, windowMs);
    } catch (err) {
      // Redis down, over quota, or slow → keep protecting with the in-memory store.
      console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', event: 'rate_limit.redis_fallback', error: err instanceof Error ? err.message : String(err) }));
    }
  }
  return memoryStore.hit(key, limit, windowMs);
}

export function tooManyRequests(retryAfter: number): Response {
  return new Response(JSON.stringify({ error: 'Too many requests. Please slow down.' }), {
    status: 429,
    headers: { 'Content-Type': 'application/json', 'Retry-After': String(retryAfter) },
  });
}
