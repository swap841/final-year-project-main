/**
 * FILE: src/app/api/stats/route.ts
 * PURPOSE: Public JSON of live platform counts (cached 60 s).
 * TYPE: api-route
 * CALLED BY: external consumers / landing re-fetch
 * CALLS: lib/supabase/queries/stats → getPublicStats
 * EXPORTS: GET()
 * CONTROL FLOW: 1. request → 2. public_stats() RPC → 3. JSON with Cache-Control 60 s
 * SIZE: small
 */
import { getPublicStats } from '@/lib/supabase/queries/stats';

export const revalidate = 60;

export async function GET() {
  const stats = await getPublicStats();
  return Response.json({ stats }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
}
