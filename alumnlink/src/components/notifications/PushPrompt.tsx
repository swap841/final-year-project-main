'use client';
/**
 * FILE: src/components/notifications/PushPrompt.tsx
 * PURPOSE: "Enable notifications" button — requests permission only after a user click, then registers the FCM token.
 * TYPE: component
 * CALLED BY: components/layout/TopBar.tsx (compact), app/(app)/settings/account/page.tsx
 * CALLS: lib/fcm → requestPermissionAndRegister, hooks/useToast
 * EXPORTS: PushPrompt
 * CONTROL FLOW: click → permission → SW register → token → /api/fcm/register → toast result
 * SIZE: small
 */
import { useEffect, useState } from 'react';
import { requestPermissionAndRegister } from '@/lib/fcm';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

export function PushPrompt({ compact }: { compact?: boolean }) {
  const { toast } = useToast();
  const [state, setState] = useState<'unknown' | 'default' | 'granted' | 'denied'>('unknown');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setState(typeof Notification === 'undefined' ? 'denied' : Notification.permission === 'default' ? 'default' : Notification.permission);
  }, []);

  if (compact && state !== 'default') return null;

  async function enable() {
    setBusy(true);
    try {
      const r = await requestPermissionAndRegister();
      setState(r === 'granted' ? 'granted' : 'denied');
      toast(r === 'granted' ? 'Push notifications enabled' : r === 'denied' ? 'Notifications blocked in browser settings' : 'Push is not available on this device', r === 'granted' ? 'success' : 'info');
    } catch {
      toast('Could not enable notifications', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (compact) {
    return <Button variant="ghost" size="icon" aria-label="Enable push notifications" onClick={enable} loading={busy} data-testid="push-enable-icon-btn"><Icon name="notifications_active" /></Button>;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-body-md text-on-surface-variant">{state === 'granted' ? 'Push notifications are on for this device.' : 'Get instant alerts for approvals, messages and requests.'}</p>
      {state !== 'granted' && <Button variant="outline" onClick={enable} loading={busy} data-testid="push-enable-btn">Enable notifications</Button>}
    </div>
  );
}
