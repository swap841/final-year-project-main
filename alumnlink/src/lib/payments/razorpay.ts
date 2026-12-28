import 'server-only';
/**
 * FILE: src/lib/payments/razorpay.ts
 * PURPOSE: Razorpay adapter — order creation (UPI/cards/netbanking via Checkout.js), client signature verify, webhook HMAC verify.
 * TYPE: lib
 * CALLED BY: lib/payments/index.ts → ADAPTERS
 * CALLS: razorpay SDK (orders.create), node:crypto HMAC, lib/env
 * EXPORTS: razorpayAdapter
 * CONTROL FLOW: createOrder → Razorpay order → checkout payload; webhook → HMAC(rawBody, RAZORPAY_WEBHOOK_SECRET) → payment.captured/failed
 * SIZE: small
 */
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { publicEnv, serverEnv } from '@/lib/env';
import type { PaymentProviderAdapter } from '@/lib/payments/types';
import { withTimeout } from '@/lib/timeout';

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const hmac = (data: string, secret: string) => crypto.createHmac('sha256', secret).update(data).digest('hex');

type RzpWebhook = { event: string; payload: { payment?: { entity: { id: string; order_id: string } } } };

export const razorpayAdapter: PaymentProviderAdapter = {
  id: 'RAZORPAY',
  label: 'UPI / Cards / Netbanking',
  isConfigured() {
    const e = serverEnv();
    return Boolean(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET);
  },
  async createOrder({ amountPaise, donationId, donor }) {
    const e = serverEnv();
    const rzp = new Razorpay({ key_id: e.RAZORPAY_KEY_ID, key_secret: e.RAZORPAY_KEY_SECRET });
    const order = await withTimeout(
      rzp.orders.create({ amount: amountPaise, currency: 'INR', receipt: donationId.slice(0, 40), notes: { donationId } }),
      10_000, 'razorpay order',
    );
    return {
      providerOrderId: order.id,
      checkoutPayload: {
        key: publicEnv.razorpayKeyId || e.RAZORPAY_KEY_ID, order_id: order.id, amount: amountPaise, currency: 'INR',
        name: 'AlumnLink', description: 'Alumni donation', prefill: { name: donor.name, email: donor.email },
      },
    };
  },
  verifyClientPayment({ orderId, paymentId, signature }) {
    return safeEqual(hmac(`${orderId}|${paymentId}`, serverEnv().RAZORPAY_KEY_SECRET), signature);
  },
  verifyWebhook(rawBody, headers) {
    const secret = serverEnv().RAZORPAY_WEBHOOK_SECRET;
    const sig = headers.get('x-razorpay-signature') ?? '';
    if (!secret || !safeEqual(hmac(rawBody, secret), sig)) throw new Error('Invalid webhook signature');
    const body = JSON.parse(rawBody) as RzpWebhook;
    const entity = body.payload.payment?.entity;
    const eventId = headers.get('x-razorpay-event-id') ?? `${body.event}:${entity?.id ?? 'none'}`;
    if (!entity) return { eventId, orderId: '', paymentId: null, status: 'IGNORED' };
    const status = body.event === 'payment.captured' ? 'PAID' : body.event === 'payment.failed' ? 'FAILED' : 'IGNORED';
    return { eventId, orderId: entity.order_id, paymentId: entity.id, status };
  },
};
