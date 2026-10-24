/**
 * FILE: src/app/(public)/invite/[token]/page.tsx
 * PURPOSE: Invite landing — shows role + scope; prompts Google sign-in (with next back here) or Accept if already signed in.
 * TYPE: page
 * CALLED BY: link in invite email (lib/mailer → inviteEmail)
 * CALLS: lib/supabase/admin (invite lookup by token — server only), lib/permissions → getSession, GoogleButton, AcceptInviteButton
 * EXPORTS: default InvitePage, generateMetadata
 * CONTROL FLOW: 1. token → invite → invalid? message 2. not signed in → Google (trigger auto-attaches on first signup)
 *               3. signed in & accepted/role present → go home 4. signed in → Accept → /api/invites/accept
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { getSession } from '@/lib/permissions';
import { GoogleButton } from '@/components/onboarding/GoogleButton';
import { AcceptInviteButton } from '@/components/invites/InviteActions';
import { EmptyState } from '@/components/ui/display';
import { buttonVariants } from '@/components/ui/button';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/constants';
import type { Invite } from '@/types/database';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Accept invitation', robots: { index: false } };
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return <div className="mx-auto max-w-md px-4 py-20"><EmptyState icon="link_off" title="Invalid invite link" /></div>;
  const db = createAdminClient();
  const { data } = await db.from('invites').select('*').eq('token', token).maybeSingle();
  const invite = data as Invite | null;
  const session = await getSession();
  if (!invite || invite.status === 'REVOKED' || (invite.status === 'PENDING' && new Date(invite.expires_at) < new Date())) {
    return <div className="mx-auto max-w-md px-4 py-20"><EmptyState icon="link_off" title="This invite has expired or was revoked" description="Ask your administrator to send a new one." /></div>;
  }
  const scopeId = invite.college_id ?? invite.institution_id;
  const { data: inst } = await db.from('institutions').select('name').eq('id', scopeId ?? '').maybeSingle();
  const accepted = invite.status === 'ACCEPTED';
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8" data-testid="invite-card">
        <p className="font-code text-caption uppercase tracking-widest text-secondary">Invitation</p>
        <h1 className="mt-2 text-headline-lg">Join {inst?.name ?? 'AlumnLink'} as {ROLE_LABELS[invite.role]}</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">Sent to <b>{invite.email}</b>. Sign in with this exact Google account.</p>
        <div className="mt-6">
          {accepted ? (
            <Link href={session ? ROLE_HOME[invite.role] : '/login'} className={buttonVariants({ size: 'lg', className: 'w-full' })} data-testid="invite-continue-link">Invite accepted — continue</Link>
          ) : session ? (
            session.email === invite.email.toLowerCase() ? <AcceptInviteButton token={token} /> : <p role="alert" className="rounded-lg bg-error-container px-3 py-2 text-body-sm text-on-error-container">You are signed in as {session.email}. Sign out and sign in with {invite.email}.</p>
          ) : (
            <GoogleButton next={`/invite/${token}`} />
          )}
        </div>
      </div>
    </div>
  );
}
