/**
 * FILE: src/app/(app)/settings/account/page.tsx
 * PURPOSE: Account settings — push notifications toggle, privacy levels, two-factor (TOTP), sign-in email, sign out.
 * TYPE: page
 * CALLED BY: sidebar nav "Settings"
 * CALLS: lib/permissions → requireUser, lib/supabase/server (privacy_settings), PushPrompt, PrivacyForm
 * EXPORTS: default AccountSettingsPage
 * CONTROL FLOW: load privacy rows → render cards
 * SIZE: small
 */
import Link from 'next/link';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/display';
import { PushPrompt } from '@/components/notifications/PushPrompt';
import { PrivacyForm } from '@/components/social/ProfileForms';

export default async function AccountSettingsPage() {
  const s = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from('privacy_settings').select('field, visibility').eq('user_id', s.userId);
  const initial = Object.fromEntries((data ?? []).map((r: { field: string; visibility: string }) => [r.field, r.visibility]));
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" />
      <Card><CardHeader title="Push notifications" /><PushPrompt /></Card>
      <Card><CardHeader title="Privacy" description="Applies to your profile page. Your ID documents are never shown to other members." /><PrivacyForm initial={initial} /></Card>
      <Card>
        <CardHeader title="Two-factor authentication" description="An admin account needs an authenticator app (TOTP) when the platform requires it." />
        <Link href="/mfa" className="text-label-md text-secondary hover:underline" data-testid="settings-mfa-link">Open two-factor settings</Link>
      </Card>
      <Card>
        <CardHeader title="Account" description={`Signed in with Google as ${s.email}`} />
        <form action="/auth/signout" method="post"><button className="text-label-md text-error hover:underline" data-testid="settings-signout-btn">Sign out of this device</button></form>
      </Card>
    </div>
  );
}
