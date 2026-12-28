/**
 * FILE: src/app/api/payments/webhook/[provider]/route.ts
 * PURPOSE: Gateway webhooks — raw-body signature verification, idempotency via payment_events.event_id, donation settlement.
 * TYPE: api-route
 * CALLED BY: Razorpay servers → POST {APP_URL}/api/payments/webhook/razorpay (no origin check; signature instead)
 * CALLS: lib/payments → getAdapter(...).verifyWebhook, lib/supabase/admin (payment_events), lib/payments/complete → settleDonation
 * EXPORTS: POST(req, {params})
 * CONTROL FLOW: raw text → verifyWebhook (401 on bad sig) → insert payment_events (unique conflict → 200 duplicate) → settle PAID/FAILED → processed_at
 * SIZE: small
 */
import { getAdapter } from '@/lib/payments';
import { settleDonation } from '@/lib/payments/complete';
import { createAdminClient } from '@/lib/supabase/admin';
import { log } from '@/lib/log';

export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const adapter = getAdapter((await params).provider);
  if (!adapter || adapter.id === 'MANUAL_UPI') return Response.json({ error: 'Unknown provider' }, { status: 404 });
  const raw = await req.text();
  let result;
  try {
    result = adapter.verifyWebhook(raw, req.headers);
  } catch {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const db = createAdminClient();
  const { data: ev, error } = await db.from('payment_events').insert({ provider: adapter.id, event_id: result.eventId, payload }).select('id').single();
  if (error) {
    if (error.code === '23505') {
      log('info', 'webhook.duplicate', { provider: adapter.id, eventId: result.eventId });
      return Response.json({ ok: true, duplicate: true });
    }
    log('error', 'webhook.store_failed', { provider: adapter.id, error: error.message });
    return Response.json({ error: 'Storage error' }, { status: 500 });
  }
  log('info', 'webhook.received', { provider: adapter.id, eventId: result.eventId, status: result.status });
  if (result.status !== 'IGNORED' && result.orderId) {
    await settleDonation({ provider: adapter.id, orderId: result.orderId }, result.status, result.paymentId, null);
  }
  await db.from('payment_events').update({ processed_at: new Date().toISOString() }).eq('id', ev.id);
  return Response.json({ ok: true });
}
