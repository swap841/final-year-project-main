/**
 * FILE: src/app/api/health/route.ts
 * PURPOSE: Health check for Render / uptime monitor — confirms the app AND the database are reachable (AL-04).
 * TYPE: api-route
 * CALLED BY: Render health check, uptime pingers
 * CALLS: lib/supabase/server → createAnonClient, lib/timeout → withTimeout
 * EXPORTS: GET(): 200 {ok,db:"up"} | 503 {ok:false,db:"down"}
 * CONTROL FLOW: 1. cheap head count on institutions (anon, 2 s timeout) → 2. 200 or 503
 * SIZE: small
 */
import { createAnonClient } from '@/lib/supabase/server';
import { withTimeout } from '@/lib/timeout';
import { log } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function GET() {
  const started = Date.now();
  try {
    const { error } = await withTimeout(
      Promise.resolve(createAnonClient().from('institutions').select('id', { head: true, count: 'exact' }).limit(1)),
      2000,
      'health db check',
    );
    if (error) throw new Error(error.message);
    return Response.json(
      { ok: true, db: 'up', ms: Date.now() - started, ts: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    log('error', 'health.db_down', { ms: Date.now() - started, error: err instanceof Error ? err.message : String(err) });
    return Response.json(
      { ok: false, db: 'down', ms: Date.now() - started, ts: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
