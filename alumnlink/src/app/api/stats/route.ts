/**
 * FILE: src/app/api/stats/route.ts
 * PURPOSE: Public JSON of live platform counts (cached 60 s) — 503 when the RPC fails instead of a silent null (AL-03).
 * TYPE: api-route
 * CALLED BY: external consumers / landing re-fetch
 * CALLS: lib/supabase/queries/stats → getPublicStats
 * EXPORTS: GET()
 * CONTROL FLOW: 1. request → 2. public_stats() RPC → 3. 200 JSON (Cache-Control 60 s) or 503 when it is unavailable
 * SIZE: small
 */
import { getPublicStats } from '@/lib/supabase/queries/stats';
import { log } from '@/lib/log';

export const revalidate = 60;

export async function GET() {
  const stats = await getPublicStats();
  if (!stats) {
    log('error', 'stats.unavailable', {});
    return Response.json({ error: 'Stats are unavailable right now.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  return Response.json({ stats }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
}
