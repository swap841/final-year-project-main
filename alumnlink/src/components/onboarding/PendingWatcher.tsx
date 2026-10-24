'use client';
/**
 * FILE: src/components/onboarding/PendingWatcher.tsx
 * PURPOSE: Waits for a verification decision — realtime UPDATE on own verification_requests + 30 s polling fallback.
 * TYPE: component
 * CALLED BY: app/onboarding/pending/page.tsx
 * CALLS: hooks/useRealtime (verification_requests filter user_id), next/navigation → router.refresh
 * EXPORTS: PendingWatcher
 * CONTROL FLOW: faculty decision → realtime event / poll → router.refresh() → page server-redirects on APPROVED
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useRealtime } from '@/hooks/useRealtime';

export function PendingWatcher({ userId }: { userId: string }) {
  const router = useRouter();
  useRealtime({ table: 'verification_requests', filter: `user_id=eq.${userId}`, event: 'UPDATE' }, () => router.refresh());
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 30_000);
    return () => {
      clearInterval(t);
    };
  }, [router]);
  return null;
}
