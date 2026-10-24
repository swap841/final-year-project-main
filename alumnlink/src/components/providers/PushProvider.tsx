'use client';
/**
 * FILE: src/components/providers/PushProvider.tsx
 * PURPOSE: Shows foreground FCM messages as toasts (only when permission already granted; never prompts on its own).
 * TYPE: component
 * CALLED BY: components/layout/AppShell.tsx
 * CALLS: lib/fcm → listenForeground, hooks/useToast
 * EXPORTS: PushProvider
 * CONTROL FLOW: mount → onMessage listener → toast(title) → unmount → unsubscribe
 * SIZE: small
 */
import { useEffect } from 'react';
import { listenForeground } from '@/lib/fcm';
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
  return null;
}
