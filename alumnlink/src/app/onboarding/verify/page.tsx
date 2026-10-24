/**
 * FILE: src/app/onboarding/verify/page.tsx
 * PURPOSE: Onboarding step 2 — verification form (or redirect if already pending/approved).
 * TYPE: page
 * CALLED BY: RoleSelectForm success, /onboarding/pending (when NEEDS_CORRECTION / REJECTED)
 * CALLS: lib/permissions → getSession, lib/supabase/server (verification_requests, users), components/onboarding/VerifyForm
 * EXPORTS: default VerifyPage
 * CONTROL FLOW: 1. no member role → role-select 2. latest request PENDING → pending; verified → dashboard 3. render form
 * SIZE: small
 */
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { VerifyForm } from '@/components/onboarding/VerifyForm';

export default async function VerifyPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  const member = s.roles.find((r) => r.role === 'STUDENT' || r.role === 'ALUMNI');
  if (!member) redirect('/onboarding/role-select');
  if (s.verified) redirect('/dashboard');
  const supabase = await createClient();
  const [{ data: last }, { data: profile }] = await Promise.all([
    supabase.from('verification_requests').select('status, review_notes').eq('user_id', s.userId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('users').select('name').eq('id', s.userId).maybeSingle(),
  ]);
  if (last?.status === 'PENDING') redirect('/onboarding/pending');
  return (
    <div>
      <p className="font-code text-caption uppercase tracking-widest text-secondary">Step 2 of 3</p>
      <h1 className="mb-8 mt-2 text-headline-xl-mobile md:text-headline-xl">Verify your {member.role === 'STUDENT' ? 'enrollment' : 'alumni status'}</h1>
      <VerifyForm userId={s.userId} role={member.role as 'STUDENT' | 'ALUMNI'} defaultName={profile?.name ?? ''} correctionNote={last && last.status !== 'APPROVED' ? last.review_notes : null} />
    </div>
  );
}
