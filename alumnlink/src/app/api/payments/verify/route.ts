/**
 * FILE: src/app/api/payments/verify/route.ts
 * PURPOSE: Razorpay Checkout success callback — verifies the HMAC signature, then settles the donor's own donation (webhook remains source of truth; both idempotent).
 * TYPE: api-route
 * CALLED BY: components/donations/DonateForm.tsx (Razorpay handler)
 * CALLS: lib/http, lib/rate-limit, lib/validators → razorpayVerifySchema, lib/permissions → requireUser, lib/payments/razorpay → verifyClientPayment, lib/payments/complete → settleDonation
 * EXPORTS: POST(req)
 * CONTROL FLOW: origin → auth → validate → signature check → donation belongs to caller → settleDonation PAID
 * SIZE: small
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { LIMITS, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { razorpayVerifySchema } from '@/lib/validators';
import { PermissionError, requireUser } from '@/lib/permissions';
import { razorpayAdapter } from '@/lib/payments/razorpay';
import { settleDonation } from '@/lib/payments/complete';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const s = await requireUser();
    const rl = await rateLimit(`payv:${s.userId}`, LIMITS.payments.limit, LIMITS.payments.windowMs, { durable: true });
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
    const v = razorpayVerifySchema.parse(await req.json());
    if (!razorpayAdapter.verifyClientPayment?.({ orderId: v.razorpay_order_id, paymentId: v.razorpay_payment_id, signature: v.razorpay_signature })) throw new PermissionError('Payment signature mismatch.', 400);
    const { data: d } = await createAdminClient().from('donations').select('id, donor_id').eq('provider', 'RAZORPAY').eq('provider_order_id', v.razorpay_order_id).maybeSingle();
    if (!d || d.donor_id !== s.userId) throw new PermissionError('Donation not found.', 404);
    await settleDonation({ donationId: d.id }, 'PAID', v.razorpay_payment_id, s.userId);
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
