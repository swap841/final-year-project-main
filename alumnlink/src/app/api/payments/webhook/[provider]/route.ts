/**
 * FILE: src/app/api/payments/webhook/[provider]/route.ts
 * PURPOSE: Gateway webhooks — raw-body signature verification, idempotency via payment_events.event_id, donation settlement.
 * TYPE: api-route
 * CALLED BY: Razorpay servers → POST {APP_URL}/api/payments/webhook/razorpay (no origin check; signature instead)
 * CALLS: lib/payments → getAdapter(...).verifyWebhook, lib/supabase/admin (payment_events), lib/payments/complete → settleDonation
 * EXPORTS: POST(req, {params})
 * CONTROL FLOW: raw text → verifyWebhook (401 on bad sig) → insert payment_events (unique event_id) → read the row
 *               → processed_at set? 200 duplicate : settle PAID/FAILED → processed_at
 *               → settle throws? 500 so the gateway retries; the retry processes the same unprocessed row (Phase 2)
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

  // 1. Store the event once (event_id is unique). A duplicate insert means the gateway retried.
  const { error: insertError } = await db.from('payment_events').insert({ provider: adapter.id, event_id: result.eventId, payload });
  if (insertError && insertError.code !== '23505') {
    log('error', 'webhook.store_failed', { provider: adapter.id, error: insertError.message });
    return Response.json({ error: 'Storage error' }, { status: 500 });
  }
  const { data: ev } = await db.from('payment_events').select('id, processed_at').eq('event_id', result.eventId).maybeSingle();
  if (!ev) {
    log('error', 'webhook.event_missing', { provider: adapter.id, eventId: result.eventId });
    return Response.json({ error: 'Storage error' }, { status: 500 });
  }

  // 2. Phase 2 (AUD-32): a retry is skipped ONLY if the event was really processed. A row left with
  //    processed_at null (the first attempt failed) is processed now instead of being skipped.
  if (ev.processed_at) {
    log('info', 'webhook.duplicate', { provider: adapter.id, eventId: result.eventId });
    return Response.json({ ok: true, duplicate: true });
  }
  log('info', 'webhook.received', { provider: adapter.id, eventId: result.eventId, status: result.status });

  if (result.status !== 'IGNORED' && result.orderId) {
    try {
      await settleDonation({ provider: adapter.id, orderId: result.orderId }, result.status, result.paymentId, null);
    } catch (err) {
      // 500 → the gateway retries; the event stays unprocessed and the retry runs it again.
      log('error', 'webhook.settle_failed', { provider: adapter.id, eventId: result.eventId, error: err instanceof Error ? err.message : String(err) });
      return Response.json({ error: 'Settlement failed' }, { status: 500 });
    }
  }

  const { error: markError } = await db.from('payment_events').update({ processed_at: new Date().toISOString() }).eq('id', ev.id);
  if (markError) log('error', 'webhook.mark_failed', { provider: adapter.id, eventId: result.eventId, error: markError.message });
  return Response.json({ ok: true });
}
