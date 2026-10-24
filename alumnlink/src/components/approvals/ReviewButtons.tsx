'use client';
/**
 * FILE: src/components/approvals/ReviewButtons.tsx
 * PURPOSE: Approve/Reject buttons for jobs and events + VerificationDecision panel (notes + 3 decisions).
 * TYPE: component
 * CALLED BY: components/approvals/ApprovalList.tsx, app/(app)/tpo/jobs/[id], app/(app)/faculty/verification/[id]
 * CALLS: lib/actions/content → reviewJob/reviewEvent, lib/actions/verification → reviewVerification, hooks/useToast
 * EXPORTS: ReviewButtons, VerificationDecision
 * CONTROL FLOW: click → server action → toast → router.refresh / back to queue
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { reviewEvent, reviewJob } from '@/lib/actions/content';
import { reviewVerification } from '@/lib/actions/verification';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/input';

export function ReviewButtons({ id, kind }: { id: string; kind: 'job' | 'event' }) {
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const act = (decision: 'APPROVED' | 'REJECTED') => start(async () => {
    const r = await (kind === 'job' ? reviewJob : reviewEvent)({ id, decision });
    toast(r.ok ? `Marked ${decision.toLowerCase()}` : r.error, r.ok ? 'success' : 'error');
    router.refresh();
  });
  return (
    <div className="flex gap-2">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => act('APPROVED')} data-testid={`approve-${kind}-${id}`}>Approve</Button>
      <Button size="sm" variant="outline" className="text-error" disabled={pending} onClick={() => act('REJECTED')} data-testid={`reject-${kind}-${id}`}>Reject</Button>
    </div>
  );
}

export function VerificationDecision({ requestId }: { requestId: string }) {
  const { toast } = useToast();
  const router = useRouter();
  const [notes, setNotes] = useState('');
  const [pending, start] = useTransition();
  const act = (decision: 'APPROVED' | 'REJECTED' | 'NEEDS_CORRECTION') => start(async () => {
    const r = await reviewVerification({ requestId, decision, ...(notes ? { notes } : {}) });
    if (!r.ok) return toast(r.error, 'error');
    toast('Decision saved', 'success');
    router.push('/faculty/verification-queue');
  });
  return (
    <div className="space-y-4" data-testid="verification-decision">
      <Field label="Note to applicant (required for reject / correction)" htmlFor="vnotes"><Textarea id="vnotes" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="verification-notes" /></Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={pending} onClick={() => act('APPROVED')} data-testid="verification-approve-btn">Approve</Button>
        <Button variant="outline" disabled={pending} onClick={() => act('NEEDS_CORRECTION')} data-testid="verification-correction-btn">Needs correction</Button>
        <Button variant="danger" disabled={pending} onClick={() => act('REJECTED')} data-testid="verification-reject-btn">Reject</Button>
      </div>
    </div>
  );
}
