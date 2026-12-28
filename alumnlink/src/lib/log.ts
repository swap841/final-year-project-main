/**
 * FILE: src/lib/log.ts
 * PURPOSE: One-line JSON logs (ts, level, event, fields) so Render logs can be searched and timed (AL-11).
 * TYPE: lib
 * CALLED BY: lib/http.ts, app/api/health, app/api/stats, app/api/payments/webhook/[provider], lib/supabase/queries/stats
 * CALLS: console (log/warn/error)
 * EXPORTS: log(level, event, fields), requestId()
 * CONTROL FLOW: caller → JSON.stringify one line → console
 * SIZE: small
 */
export type LogLevel = 'info' | 'warn' | 'error';

export function log(level: LogLevel, event: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  // eslint-disable-next-line no-console
  else console.log(line);
}

export function requestId(): string {
  return Math.random().toString(36).slice(2, 10);
}
