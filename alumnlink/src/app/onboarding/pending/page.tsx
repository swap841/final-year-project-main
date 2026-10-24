/**
 * FILE: src/app/onboarding/pending/page.tsx
 * PURPOSE: Onboarding step 3 — "under review" status page; unlocks dashboard on approval.
 * TYPE: page
 * CALLED BY: middleware (unverified members), VerifyForm success
 * CALLS: lib/permissions → getSession, lib/supabase/server (verification_requests), components/onboarding/PendingWatcher
 * EXPORTS: default PendingPage
 * CONTROL FLOW: verified → /dashboard; no request → /onboarding/verify; NEEDS_CORRECTION/REJECTED → show note + resubmit link; PENDING → watcher
 * SIZE: small
 */
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { PendingWatcher } from '@/components/onboarding/PendingWatcher';
import { StatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { formatDateTime } from '@/lib/utils';

export default async function PendingPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.verified) redirect('/dashboard');
  if (s.roleNames.length === 0) redirect('/onboarding/role-select');
  const supabase = await createClient();
  const { data: req } = await supabase.from('verification_requests').select('status, review_notes, created_at').eq('user_id', s.userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!req) redirect('/onboarding/verify');
  const pending = req.status === 'PENDING';
  return (
    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center" data-testid="pending-card">
      {pending && <PendingWatcher userId={s.userId} />}
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[9999px] bg-secondary-container/50"><Icon name={pending ? 'hourglass_top' : 'edit_note'} className="text-[28px] text-on-secondary-fixed-variant" /></span>
      <h1 className="mt-4 text-headline-lg">{pending ? 'Your profile is under review' : req.status === 'REJECTED' ? 'Verification was not approved' : 'A correction is needed'}</h1>
      <div className="mt-3 flex justify-center"><StatusBadge status={req.status} /></div>
      <p className="mt-3 text-body-md text-on-surface-variant">
        {pending ? `Submitted ${formatDateTime(req.created_at)}. Faculty of your college will review it — this page updates automatically.` : req.review_notes ?? 'Please check your details and submit again.'}
      </p>
      {!pending && <Link href="/onboarding/verify" className={buttonVariants({ className: 'mt-6' })} data-testid="resubmit-link">Update and resubmit</Link>}
    </div>
  );
}
