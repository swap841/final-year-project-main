/**
 * FILE: src/app/api/payments/create-order/route.ts
 * PURPOSE: Create a donation row (server-computed, CREATED) and a gateway order; returns checkout payload.
 * TYPE: api-route
 * CALLED BY: components/donations/DonateForm.tsx
 * CALLS: lib/http, lib/rate-limit (10/min), lib/validators → createOrderSchema, lib/permissions → requireUser/requireVerified,
 *        lib/payments → getEnabledProviders/getAdapter/getGatewayConfig, lib/supabase/admin (donations insert/update — no client INSERT policy)
 * EXPORTS: POST(req)
 * CONTROL FLOW: origin → auth+verified → rate limit → validate → provider enabled for college? → insert donation → adapter.createOrder → save order id, status PENDING → payload
 * SIZE: small
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { LIMITS, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { createOrderSchema } from '@/lib/validators';
import { PermissionError, requireUser, requireVerified } from '@/lib/permissions';
import { getAdapter, getEnabledProviders, getGatewayConfig } from '@/lib/payments';
import { createAdminClient } from '@/lib/supabase/admin';
import { resolveAppUrl } from '@/lib/env';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const s = await requireUser();
    requireVerified(s);
    const rl = await rateLimit(`pay:${s.userId}`, LIMITS.payments.limit, LIMITS.payments.windowMs, { durable: true });
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
    const v = createOrderSchema.parse(await req.json());
    const enabled = await getEnabledProviders(v.collegeId);
    const adapter = getAdapter(v.provider);
    if (!adapter || !enabled.some((p) => p.provider === v.provider)) throw new PermissionError('This payment method is not available.', 400);
    const db = createAdminClient();
    const { data: profile } = await db.from('users').select('name, email').eq('id', s.userId).single();
    const { data: donation, error } = await db.from('donations').insert({
      donor_id: s.userId, college_id: v.collegeId, campaign: v.campaign, amount_paise: v.amountPaise, provider: v.provider, status: 'CREATED',
    }).select('id').single();
    if (error) throw error;
    const gw = await getGatewayConfig(v.collegeId, v.provider);
    try {
      const order = await adapter.createOrder({ amountPaise: v.amountPaise, donationId: donation.id, donor: { name: profile?.name ?? '', email: profile?.email ?? s.email }, returnUrl: `${resolveAppUrl(req.headers)}/donations`, gatewayConfig: gw?.config ?? null });
      await db.from('donations').update({ provider_order_id: order.providerOrderId, status: 'PENDING' }).eq('id', donation.id);
      return json({ ok: true, donationId: donation.id, provider: v.provider, checkout: order.checkoutPayload });
    } catch (err) {
      await db.from('donations').update({ status: 'FAILED' }).eq('id', donation.id);
      if (err instanceof Error && err.message.startsWith('USER:')) throw new PermissionError(err.message.slice(5), 400);
      throw err;
    }
  } catch (err) {
    return handleError(err);
  }
}
