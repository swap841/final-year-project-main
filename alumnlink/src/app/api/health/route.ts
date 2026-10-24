/**
 * FILE: src/app/api/health/route.ts
 * PURPOSE: Keep-alive health check for Render (no DB call).
 * TYPE: api-route
 * CALLED BY: Render health check, uptime pingers
 * CALLS: none
 * EXPORTS: GET(): {ok:true, ts}
 * CONTROL FLOW: 1. request → 2. return JSON immediately
 * SIZE: small
 */
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ ok: true, ts: new Date().toISOString() });
}
