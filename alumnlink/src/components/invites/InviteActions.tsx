'use client';
/**
 * FILE: src/components/invites/InviteActions.tsx
 * PURPOSE: Client buttons for invites — RevokeInviteButton (admin list) and AcceptInviteButton (invite page, logged in).
 * TYPE: component
 * CALLED BY: components/invites/InviteTable.tsx, app/(public)/invite/[token]/page.tsx
 * CALLS: POST /api/invites/revoke, POST /api/invites/accept, hooks/useToast
 * EXPORTS: RevokeInviteButton, AcceptInviteButton
 * CONTROL FLOW: click → fetch → toast → refresh / navigate to role home
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/useToast';

async function post(url: string, body: unknown): Promise<{ ok: boolean; data: { error?: string; next?: string } }> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: res.ok, data: (await res.json()) as { error?: string; next?: string } };
}

export function RevokeInviteButton({ inviteId }: { inviteId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" variant="ghost" className="text-error" loading={busy} data-testid={`revoke-invite-${inviteId}`} onClick={async () => {
      setBusy(true);
      const r = await post('/api/invites/revoke', { inviteId });
      setBusy(false);
      toast(r.ok ? 'Invite revoked' : r.data.error ?? 'Failed', r.ok ? 'success' : 'error');
      router.refresh();
    }}>Revoke</Button>
  );
}

export function AcceptInviteButton({ token }: { token: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button size="lg" className="w-full" loading={busy} data-testid="accept-invite-btn" onClick={async () => {
      setBusy(true);
      const r = await post('/api/invites/accept', { token });
      setBusy(false);
      if (!r.ok) return toast(r.data.error ?? 'Could not accept invite', 'error');
      toast('Welcome aboard!', 'success');
      router.push(r.data.next ?? '/');
    }}>Accept invite</Button>
  );
}
