'use client';
/**
 * FILE: src/hooks/useRealtime.ts
 * PURPOSE: Subscribe to Supabase postgres_changes for a table/filter; always unsubscribes on cleanup.
 * TYPE: hook
 * CALLED BY: components/messaging/ChatWindow.tsx, components/notifications/NotificationBell.tsx, components/onboarding/PendingWatcher.tsx, components/messaging/InboxLive.tsx
 * CALLS: lib/supabase/client → channel().on('postgres_changes').subscribe()
 * EXPORTS: useRealtime<T>(opts, onChange)
 * CONTROL FLOW: mount → channel subscribe → DB change → callback(payload.new) → unmount → removeChannel
 * SIZE: small
 */
import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

type Opts = { table: string; filter?: string; event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*'; enabled?: boolean };
export type RealtimeMeta<T> = { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; old: Partial<T> };

export function useRealtime<T>(opts: Opts, onChange: (row: T, meta: RealtimeMeta<T>) => void) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  const { table, filter, event = 'INSERT', enabled = true } = opts;
  useEffect(() => {
    if (!enabled) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`rt:${table}:${filter ?? 'all'}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event, schema: 'public', table, filter }, (payload) => cb.current(payload.new as T, { eventType: payload.eventType, old: payload.old as Partial<T> }))
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, filter, event, enabled]);
}
