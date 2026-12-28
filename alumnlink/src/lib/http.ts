import 'server-only';
/**
 * FILE: src/lib/http.ts
 * PURPOSE: API-route helpers — CSRF origin check, JSON responses, error → status mapping, client IP.
 * TYPE: lib
 * CALLED BY: app/api/invites/*, app/api/payments/*, app/api/fcm/register, app/api/notifications/read
 * CALLS: lib/env, lib/permissions → PermissionError, zod → ZodError
 * EXPORTS: assertSameOrigin(req), json(data, status), handleError(err), clientIp(req)
 * CONTROL FLOW: 1. route calls assertSameOrigin → 2. work → 3. catch → handleError maps to 400/401/403/500
 * SIZE: small
 */
import { ZodError } from 'zod';
import { resolveAppUrl } from '@/lib/env';
import { PermissionError } from '@/lib/permissions';
import { log } from '@/lib/log';

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function assertSameOrigin(req: Request): void {
  const origin = req.headers.get('origin');
  if (!origin) throw new PermissionError('Cross-origin request blocked.');
  let originHost = '';
  try { originHost = new URL(origin).host; } catch { throw new PermissionError('Cross-origin request blocked.'); }
  // Behind a proxy (Render / preview worker) Host and Origin are rewritten to an
  // internal host while x-forwarded-host keeps the public one, so accept any of
  // the configured public host, the forwarded host, or the request's own Host.
  // Browsers cannot forge Origin, so a foreign origin still fails this check.
  const forwarded = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = req.headers.get('host');
  const allowed = [new URL(resolveAppUrl(req.headers)).host, forwarded, host].filter((v): v is string => Boolean(v));
  if (!allowed.includes(originHost)) throw new PermissionError('Cross-origin request blocked.');
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}

export function handleError(err: unknown): Response {
  if (err instanceof ZodError) return json({ error: err.issues[0]?.message ?? 'Invalid input' }, 400);
  if (err instanceof PermissionError) return json({ error: err.message }, err.status);
  log('error', 'api.error', { error: err instanceof Error ? err.message : String(err) });
  return json({ error: 'Something went wrong. Please try again.' }, 500);
}
