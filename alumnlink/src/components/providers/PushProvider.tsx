'use client';
/**
 * FILE: src/components/providers/PushProvider.tsx
 * PURPOSE: Shows foreground FCM messages as toasts and silently refreshes an existing FCM token.
 * TYPE: component
 * CALLED BY: components/layout/AppShell.tsx
 * CALLS: lib/fcm → ensurePushToken, listenForeground, hooks/useToast
 * EXPORTS: PushProvider
 * CONTROL FLOW: mount → ensurePushToken (only if permission already granted) → onMessage listener → toast → unmount unsubscribe
 * SIZE: small
 */
import { useEffect } from 'react';
import { ensurePushToken, listenForeground } from '@/lib/fcm';
import { useToast } from '@/hooks/useToast';

export function PushProvider() {
  const { toast } = useToast();
  useEffect(() => {
    let off: () => void = () => undefined;
    listenForeground((m) => toast(m.body ? `${m.title}: ${m.body}` : m.title, 'info')).then((fn) => {
      off = fn;
    }, () => undefined);
    return () => {
      off();
    };
  }, [toast]);
  useEffect(() => {
    ensurePushToken();
  }, []);
  return null;
}
