'use client';
/**
 * FILE: src/components/donations/ManualConfirmButtons.tsx
 * PURPOSE: College admin confirms / rejects a manual-UPI donation.
 * TYPE: component
 * CALLED BY: app/(app)/college-admin/donations/page.tsx
 * CALLS: POST /api/payments/manual-confirm, hooks/useToast
 * EXPORTS: ManualConfirmButtons
 * CONTROL FLOW: click → API → toast → refresh
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/useToast';

export function ManualConfirmButtons({ donationId }: { donationId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const act = async (decision: 'PAID' | 'FAILED') => {
    setBusy(true);
    const res = await fetch('/api/payments/manual-confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ donationId, decision }) });
    setBusy(false);
    toast(res.ok ? (decision === 'PAID' ? 'Marked as received' : 'Marked as not received') : 'Update failed', res.ok ? 'success' : 'error');
    router.refresh();
  };
  return (
    <div className="flex gap-2">
      <Button size="sm" variant="secondary" disabled={busy} onClick={() => act('PAID')} data-testid={`confirm-donation-${donationId}`}>Received</Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => act('FAILED')} data-testid={`reject-donation-${donationId}`}>Not found</Button>
    </div>
  );
}
