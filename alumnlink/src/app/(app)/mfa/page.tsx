/**
 * FILE: src/app/(app)/mfa/page.tsx
 * PURPOSE: Two-factor (TOTP) page for the signed-in user — enroll an authenticator or verify a code to reach aal2.
 * TYPE: page
 * CALLED BY: middleware redirect when an admin session needs aal2 (platform_settings.mfa_enforcement = true),
 *            and the "Two-factor authentication" card in settings/account
 * CALLS: lib/permissions → requireUser, lib/supabase/server → auth.mfa.listFactors / getAuthenticatorAssuranceLevel,
 *        components/auth/MfaForm
 * EXPORTS: default MfaPage, metadata
 * CONTROL FLOW: list factors + current AAL → MfaForm (enroll / verify) → verify → router → /dashboard
 * SIZE: small
 */
import type { Metadata } from 'next';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { PageHeader } from '@/components/ui/display';
import { MfaForm } from '@/components/auth/MfaForm';

export const metadata: Metadata = { title: 'Two-factor authentication' };

export default async function MfaPage() {
  await requireUser();
  const supabase = await createClient();
  const [{ data: factors }, { data: aal }] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  const totp = ((factors?.totp ?? []) as { id: string; friendly_name?: string | null; status: string }[]).filter((f) => f.status === 'verified');
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Two-factor authentication" description="An admin account needs a second factor (TOTP) when the platform requires it." />
      <MfaForm factors={totp.map((f) => ({ id: f.id, name: f.friendly_name ?? 'Authenticator' }))} aal={aal?.currentLevel ?? 'aal1'} />
    </div>
  );
}
