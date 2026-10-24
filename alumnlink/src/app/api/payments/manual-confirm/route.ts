/**
 * FILE: src/app/api/payments/manual-confirm/route.ts
 * PURPOSE: COLLEGE_ADMIN confirms (PAID) or rejects (FAILED) a manual-UPI donation after checking the UTR in the bank statement.
 * TYPE: api-route
 * CALLED BY: components/donations/ManualConfirmButtons.tsx
 * CALLS: lib/http, lib/validators → manualConfirmSchema, lib/permissions → requireRole (college), lib/supabase/admin, lib/payments/complete → settleDonation
 * EXPORTS: POST(req)
 * CONTROL FLOW: origin → validate → load donation (MANUAL_UPI, PENDING) → requireRole COLLEGE_ADMIN of its college → settleDonation (audit + notify + receipt)
 * SIZE: small
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { manualConfirmSchema } from '@/lib/validators';
import { PermissionError, requireRole } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { settleDonation } from '@/lib/payments/complete';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const v = manualConfirmSchema.parse(await req.json());
    const { data: d } = await createAdminClient().from('donations').select('id, college_id, provider, status').eq('id', v.donationId).maybeSingle();
    if (!d || d.provider !== 'MANUAL_UPI' || d.status !== 'PENDING') throw new PermissionError('Donation not found or not awaiting confirmation.', 404);
    const s = await requireRole(['COLLEGE_ADMIN'], { collegeId: d.college_id });
    await settleDonation({ donationId: d.id }, v.decision, null, s.userId);
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
