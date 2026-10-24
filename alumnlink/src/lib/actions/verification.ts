'use server';
/**
 * FILE: src/lib/actions/verification.ts
 * PURPOSE: Faculty / College Admin decision on a verification request (approve / reject / needs correction).
 * TYPE: server-action
 * CALLED BY: components/approvals/VerificationDecision.tsx
 * CALLS: lib/validators → reviewSchema, lib/permissions → requireRole, lib/supabase/server (RLS update), lib/supabase/admin (lookup), lib/notify, lib/audit
 * EXPORTS: reviewVerification(input)
 * CONTROL FLOW: validate → load request → requireRole FACULTY/COLLEGE_ADMIN in that college → must be PENDING, not self
 *               → update (RLS has_role_in_college) → audit → notify applicant (realtime unlocks /onboarding/pending)
 * SIZE: small
 */
import { revalidatePath } from 'next/cache';
import { safeAction, userError } from '@/lib/action';
import { requireRole } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { reviewSchema } from '@/lib/validators';
import { notify } from '@/lib/notify';
import { audit } from '@/lib/audit';

const MESSAGES = {
  APPROVED: { title: 'You are verified!', body: 'Your profile has been approved. Welcome to AlumnLink.', url: '/dashboard' },
  REJECTED: { title: 'Verification not approved', body: 'Open AlumnLink to see the reviewer note.', url: '/onboarding/pending' },
  NEEDS_CORRECTION: { title: 'Correction needed', body: 'Please update your verification details.', url: '/onboarding/verify' },
} as const;

export async function reviewVerification(input: unknown) {
  return safeAction(async () => {
    const v = reviewSchema.parse(input);
    const { data: req } = await createAdminClient().from('verification_requests').select('id, user_id, college_id, status').eq('id', v.requestId).maybeSingle();
    if (!req) throw userError('Request not found.');
    const s = await requireRole(['FACULTY', 'COLLEGE_ADMIN'], { collegeId: req.college_id });
    if (req.user_id === s.userId) throw userError('You cannot review your own request.');
    if (req.status !== 'PENDING') throw userError('This request was already reviewed.');
    if (v.decision !== 'APPROVED' && !v.notes) throw userError('Please add a note for the applicant.');
    const supabase = await createClient();
    const { error } = await supabase.from('verification_requests')
      .update({ status: v.decision, review_notes: v.notes, reviewed_by: s.userId, reviewed_at: new Date().toISOString() }).eq('id', v.requestId);
    if (error) throw error;
    await audit(s.userId, `verification.${v.decision.toLowerCase()}`, 'verification_requests', v.requestId);
    await notify(req.user_id, 'verification.decision', MESSAGES[v.decision]);
    revalidatePath('/faculty/verification-queue');
    return true;
  });
}
