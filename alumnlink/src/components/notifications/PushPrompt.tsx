'use client';
/**
 * FILE: src/components/notifications/PushPrompt.tsx
 * PURPOSE: "Enable notifications" prompt — requests permission only after a user click, then registers the FCM token.
 *          `banner` variant shows on the dashboard until the user enables push or dismisses it once.
 * TYPE: component
 * CALLED BY: components/layout/TopBar.tsx (compact), app/(app)/settings/account/page.tsx, app/(app)/dashboard/page.tsx (banner)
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

/** Dismissal is per browser/device — the notification permission itself is too, so local storage is the right scope. */
const DISMISS_KEY = 'alumnlink.pushPromptDismissed';

export function PushPrompt({ compact, banner }: { compact?: boolean; banner?: boolean }) {
  const { toast } = useToast();
  const [state, setState] = useState<'unknown' | 'default' | 'granted' | 'denied'>('unknown');
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setState(typeof Notification === 'undefined' ? 'denied' : Notification.permission === 'default' ? 'default' : Notification.permission);
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      // Private mode / storage blocked: keep showing the prompt.
    }
  }, []);

  if (compact && state !== 'default') return null;

  async function enable() {
    setBusy(true);
    try {
      const r = await requestPermissionAndRegister();
      setState(r === 'granted' ? 'granted' : 'denied');
      toast(r === 'granted' ? 'Push notifications enabled' : r === 'denied' ? 'Notifications blocked in browser settings' : 'Push is not available on this device', r === 'granted' ? 'success' : 'info');
    } catch (err) {
      console.error('[push] enable failed', err);
      toast('Could not enable notifications', 'error');
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Nothing to persist; hide for this visit.
    }
    setDismissed(true);
  }

  if (compact) {
    return <Button variant="ghost" size="icon" aria-label="Enable push notifications" onClick={enable} loading={busy} data-testid="push-enable-icon-btn"><Icon name="notifications_active" /></Button>;
  }

  if (banner) {
    if (state !== 'default' || dismissed) return null;
    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-secondary/30 bg-secondary-container/40 p-4" data-testid="push-banner">
        <div className="flex items-start gap-3">
          <Icon name="notifications_active" className="text-secondary" />
          <div>
            <p className="text-label-md text-on-surface">Turn on notifications for this site</p>
            <p className="text-caption text-on-surface-variant">Allow AlumnLink to alert you about approvals, messages and requests — even when the app is closed.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={dismiss} data-testid="push-banner-dismiss">Not now</Button>
          <Button onClick={enable} loading={busy} data-testid="push-banner-enable">Allow</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-body-md text-on-surface-variant">{state === 'granted' ? 'Push notifications are on for this device.' : 'Get instant alerts for approvals, messages and requests.'}</p>
      {state !== 'granted' && <Button variant="outline" onClick={enable} loading={busy} data-testid="push-enable-btn">Enable notifications</Button>}
    </div>
  );
}
