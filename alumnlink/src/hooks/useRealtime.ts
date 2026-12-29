'use client';
/**
 * FILE: src/hooks/useRealtime.ts
 * PURPOSE: Subscribe to Supabase postgres_changes for a table/filter. One deterministic channel per table+filter+event,
 *          the channel is closed while the tab is hidden, a refused/failed socket calls onFallback (so the caller can
 *          poll) and the subscription is retried after 5 s.
 * TYPE: hook
 * CALLED BY: components/messaging/ChatWindow.tsx, components/notifications/NotificationBell.tsx, components/onboarding/PendingWatcher.tsx
 * CALLS: lib/supabase/client → channel().on('postgres_changes').subscribe()
 * EXPORTS: useRealtime<T>(opts, onChange, onFallback?)
 * CONTROL FLOW: mount → subscribe → DB change → callback(payload.new) → unmount / hidden tab → removeChannel
 *               → CHANNEL_ERROR | TIMED_OUT | CLOSED → onFallback() once + retry in 5 s
 * SIZE: small
 */
import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

type Opts = { table: string; filter?: string; event?: 'INSERT' | 'UPDATE' | 'DELETE' | '*'; enabled?: boolean };
export type RealtimeMeta<T> = { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; old: Partial<T> };

const RETRY_MS = 5_000;

export function useRealtime<T>(opts: Opts, onChange: (row: T, meta: RealtimeMeta<T>) => void, onFallback?: () => void) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  const fb = useRef(onFallback);
  useEffect(() => {
    fb.current = onFallback;
  });

  const { table, filter, event = 'INSERT', enabled = true } = opts;

  useEffect(() => {
    if (!enabled) return;
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let failing = false;
    let stopped = false;

    const close = () => {
      if (channel) {
        supabase.removeChannel(channel);
        channel = null;
      }
    };

    const connect = () => {
      if (stopped || channel) return;
      failing = false;
      channel = supabase
        // Deterministic name: the same subscription in two components shares one channel.
        .channel(`rt:${table}:${filter ?? 'all'}:${event}`)
        .on('postgres_changes', { event, schema: 'public', table, filter }, (payload) =>
          cb.current(payload.new as T, { eventType: payload.eventType, old: payload.old as Partial<T> }),
        )
        .subscribe((status) => {
          if (stopped || failing) return;
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            // Realtime is unavailable (refused, blocked, offline). Tell the caller to poll instead.
            failing = true;
            close();
            fb.current?.();
            if (!retry) {
              retry = setTimeout(() => {
                retry = null;
                connect();
              }, RETRY_MS);
            }
          }
        });
    };

    // A hidden tab holds no channel: a student with 6 tabs open would otherwise hold 6 subscriptions.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') close();
      else connect();
    };

    connect();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisibility);
      close();
    };
  }, [table, filter, event, enabled]);
}
