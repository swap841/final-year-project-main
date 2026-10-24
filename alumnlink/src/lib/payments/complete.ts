import 'server-only';
/**
 * FILE: src/lib/payments/complete.ts
 * PURPOSE: Idempotent donation status transition (PAID/FAILED) + donor notification + receipt email + audit.
 * TYPE: lib
 * CALLED BY: app/api/payments/verify, app/api/payments/webhook/[provider], app/api/payments/manual-confirm
 * CALLS: lib/supabase/admin (donations, users, institutions), lib/notify, lib/mailer, lib/audit, lib/utils
 * EXPORTS: settleDonation({donationId? | provider+orderId}, status, paymentId, actorId)
 * CONTROL FLOW: 1. conditional update where status not in (PAID) → 2. if row changed & PAID → notify + receipt email → mark receipt_email_sent → 3. audit
 * SIZE: small
 */
import { createAdminClient } from '@/lib/supabase/admin';
import { notify } from '@/lib/notify';
import { isMailConfigured, receiptEmail, sendMail } from '@/lib/mailer';
import { audit } from '@/lib/audit';
import { formatDateTime, formatINR } from '@/lib/utils';
import type { Donation, PaymentProvider } from '@/types/database';

type Target = { donationId: string } | { provider: PaymentProvider; orderId: string };

export async function settleDonation(target: Target, status: 'PAID' | 'FAILED', paymentId: string | null, actorId: string | null): Promise<Donation | null> {
  const db = createAdminClient();
  let q = db.from('donations').update({ status, ...(paymentId ? { provider_payment_id: paymentId } : {}) }).in('status', ['CREATED', 'PENDING']);
  q = 'donationId' in target ? q.eq('id', target.donationId) : q.eq('provider', target.provider).eq('provider_order_id', target.orderId);
  const { data } = await q.select('*').maybeSingle();
  const donation = data as Donation | null;
  if (!donation) return null;

  await audit(actorId, `payment.${status.toLowerCase()}`, 'donations', donation.id, { provider: donation.provider, amount_paise: donation.amount_paise });
  if (status !== 'PAID') {
    await notify(donation.donor_id, 'donation.failed', { title: 'Donation not completed', body: 'Your payment did not go through.', url: '/donations' });
    return donation;
  }
  const amount = formatINR(donation.amount_paise);
  await notify(donation.donor_id, 'donation.paid', { title: 'Thank you!', body: `Your donation of ${amount} was received.`, url: '/donations' });
  if (isMailConfigured()) {
    const [{ data: donor }, { data: college }] = await Promise.all([
      db.from('users').select('name,email').eq('id', donation.donor_id).single(),
      db.from('institutions').select('name').eq('id', donation.college_id).single(),
    ]);
    if (donor?.email) {
      try {
        await sendMail({ to: donor.email, ...receiptEmail({ name: donor.name ?? 'Alumnus', amount, college: college?.name ?? 'your college', reference: donation.provider_payment_id ?? donation.provider_order_id ?? donation.id, date: formatDateTime(new Date()) }) });
        await db.from('donations').update({ receipt_email_sent: true }).eq('id', donation.id);
      } catch (err) {
        console.error('[receipt]', err instanceof Error ? err.message : 'mail failed');
      }
    }
  }
  return donation;
}
