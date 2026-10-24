'use client';
/**
 * FILE: src/components/mentorship/MentorshipButtons.tsx
 * PURPOSE: RequestMentorButton (modal with note), MentorRespondButtons (accept/decline), WithdrawRequestButton.
 * TYPE: component
 * CALLED BY: app/(app)/mentorship/page.tsx
 * CALLS: lib/actions/mentorship (requestMentor, respondMentorship, withdrawMentorship), hooks/useToast
 * EXPORTS: RequestMentorButton, MentorRespondButtons, WithdrawRequestButton
 * CONTROL FLOW: click → action → toast → router.refresh
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { requestMentor, respondMentorship, withdrawMentorship } from '@/lib/actions/mentorship';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Field, Textarea } from '@/components/ui/input';
import { Icon } from '@/components/ui/icon';

function useAct() {
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string, after?: () => void) => start(async () => {
    const r = await fn();
    toast(r.ok ? done : (r.error ?? 'Something went wrong'), r.ok ? 'success' : 'error');
    if (r.ok) after?.();
    router.refresh();
  });
  return { pending, run };
}

export function RequestMentorButton({ mentorId, name }: { mentorId: string; name: string | null }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const { pending, run } = useAct();
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} data-testid={`request-mentor-${mentorId}`}><Icon name="handshake" className="text-[18px]" />Request mentoring</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Ask ${name ?? 'this mentor'} to mentor you`}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => requestMentor({ mentorId, message }), 'Request sent', () => setOpen(false)); }}>
          <Field label="Note (optional)" htmlFor="mentor-note" hint="What would you like help with?">
            <Textarea id="mentor-note" rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="mentor-request-message" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={pending} data-testid="mentor-request-submit">Send request</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function MentorRespondButtons({ requestId }: { requestId: string }) {
  const { pending, run } = useAct();
  return (
    <div className="flex gap-2">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => respondMentorship(requestId, true), 'Mentee accepted')} data-testid={`accept-mentorship-${requestId}`}>Accept</Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => respondMentorship(requestId, false), 'Request declined')} data-testid={`decline-mentorship-${requestId}`}>Decline</Button>
    </div>
  );
}

export function WithdrawRequestButton({ requestId }: { requestId: string }) {
  const { pending, run } = useAct();
  return <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => withdrawMentorship(requestId), 'Request withdrawn')} data-testid={`withdraw-mentorship-${requestId}`}>Withdraw</Button>;
}
