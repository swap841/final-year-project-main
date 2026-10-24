'use server';
/**
 * FILE: src/lib/actions/donations.ts
 * PURPOSE: Donor submits the UPI transaction reference (UTR) for a manual-UPI donation; college admins are notified.
 * TYPE: server-action
 * CALLED BY: components/donations/DonateForm.tsx (manual UPI step)
 * CALLS: lib/validators → utrSchema, lib/permissions → requireUser, lib/supabase/admin (donations meta), lib/notify
 * EXPORTS: submitUtr(input)
 * CONTROL FLOW: validate → own PENDING MANUAL_UPI donation → store utr in meta → notify COLLEGE_ADMINs → admin confirms via /api/payments/manual-confirm
 * SIZE: small
 */
import { safeAction, userError } from '@/lib/action';
import { requireUser } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { utrSchema } from '@/lib/validators';
import { notify } from '@/lib/notify';
import { formatINR } from '@/lib/utils';

export async function submitUtr(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    const v = utrSchema.parse(input);
    const db = createAdminClient();
    const { data: d } = await db.from('donations').select('id, donor_id, college_id, provider, status, amount_paise').eq('id', v.donationId).maybeSingle();
    if (!d || d.donor_id !== s.userId || d.provider !== 'MANUAL_UPI' || d.status !== 'PENDING') throw userError('Donation not found.');
    const { error } = await db.from('donations').update({ meta: { utr: v.utr.toUpperCase() } }).eq('id', d.id);
    if (error) throw error;
    const { data: admins } = await db.from('user_roles').select('user_id').eq('college_id', d.college_id).eq('role', 'COLLEGE_ADMIN').eq('is_active', true);
    await Promise.all((admins ?? []).map((a: { user_id: string }) => notify(a.user_id, 'donation.utr', { title: 'UPI donation to confirm', body: `${formatINR(d.amount_paise)} · UTR ${v.utr.toUpperCase()}`, url: '/college-admin/donations' })));
    return true;
  });
}
