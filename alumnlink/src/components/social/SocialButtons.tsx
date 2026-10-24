'use client';
/**
 * FILE: src/components/social/SocialButtons.tsx
 * PURPOSE: ConnectButton, RespondButtons (accept/reject), MessageButton, MarkAllReadButton.
 * TYPE: component
 * CALLED BY: app/(app)/profile/[id], app/(app)/connections, app/(app)/notifications
 * CALLS: lib/actions/social (sendConnection, respondConnection, startConversation, markAllNotificationsRead), hooks/useToast
 * EXPORTS: ConnectButton, RespondButtons, MessageButton, MarkAllReadButton
 * CONTROL FLOW: click → action → toast → refresh / navigate to conversation
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { markAllNotificationsRead, respondConnection, sendConnection, startConversation } from '@/lib/actions/social';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

export function ConnectButton({ userId }: { userId: string }) {
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button loading={pending} data-testid="connect-btn" onClick={() => start(async () => {
    const r = await sendConnection(userId);
    toast(r.ok ? 'Request sent' : r.error, r.ok ? 'success' : 'error');
    router.refresh();
  })}><Icon name="person_add" className="text-[18px]" />Connect</Button>;
}

export function RespondButtons({ connectionId }: { connectionId: string }) {
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const act = (accept: boolean) => start(async () => {
    const r = await respondConnection(connectionId, accept);
    toast(r.ok ? (accept ? 'Connected' : 'Request declined') : r.error, r.ok ? 'success' : 'error');
    router.refresh();
  });
  return (
    <div className="flex gap-2">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => act(true)} data-testid={`accept-connection-${connectionId}`}>Accept</Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => act(false)} data-testid={`reject-connection-${connectionId}`}>Decline</Button>
    </div>
  );
}

export function MessageButton({ userId }: { userId: string }) {
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="outline" loading={pending} data-testid="message-btn" onClick={() => start(async () => {
    const r = await startConversation(userId);
    if (!r.ok) return toast(r.error, 'error');
    router.push(`/messages/${r.data}`);
  })}><Icon name="chat" className="text-[18px]" />Message</Button>;
}

export function MarkAllReadButton() {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  return <Button variant="outline" size="sm" loading={pending} data-testid="mark-all-read-btn" onClick={() => start(async () => {
    const r = await markAllNotificationsRead();
    if (!r.ok) toast(r.error, 'error');
  })}>Mark all as read</Button>;
}
