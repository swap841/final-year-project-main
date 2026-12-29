'use client';
/**
 * FILE: src/components/notifications/NotificationBell.tsx
 * PURPOSE: Bell with live unread count (initial count query + realtime INSERT on notifications for this user; if the socket
 *          is refused it polls the count every 20 s instead).
 * TYPE: component
 * CALLED BY: components/layout/TopBar.tsx
 * CALLS: lib/supabase/client (count), hooks/useRealtime (notifications INSERT filter user_id), hooks/useToast
 * EXPORTS: NotificationBell
 * CONTROL FLOW: mount → count unread → realtime insert → count+1 & toast → click → /notifications | fallback → 20 s poll
 * SIZE: small
 */
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useRealtime } from '@/hooks/useRealtime';
import { useToast } from '@/hooks/useToast';
import { useUser } from '@/hooks/useUser';
import { Icon } from '@/components/ui/icon';
import type { Notification } from '@/types/database';

export function NotificationBell() {
  const user = useUser();
  const { toast } = useToast();
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const [polling, setPolling] = useState(false);

  const refreshCount = useCallback(() => {
    createClient()
      .from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('is_read', false)
      .then(({ count: c }) => setCount(c ?? 0), () => setCount(0));
  }, [user.id]);

  // Re-read on navigation: /notifications marks every row as read server-side, so the badge must drop to 0.
  useEffect(() => {
    refreshCount();
  }, [refreshCount, pathname]);

  useRealtime<Notification>({ table: 'notifications', filter: `user_id=eq.${user.id}` }, (n) => {
    setCount((c) => c + 1);
    if (n.payload?.title) toast(n.payload.title, 'info');
  }, () => setPolling(true));

  // Phase 1: the socket was refused (offline, proxy, quota) — poll the unread count instead.
  useEffect(() => {
    if (!polling) return;
    const t = setInterval(refreshCount, 20_000);
    return () => clearInterval(t);
  }, [polling, refreshCount]);

  return (
    <Link href="/notifications" aria-label={`Notifications, ${count} unread`} className="relative flex h-10 w-10 items-center justify-center rounded-[9999px] hover:bg-surface-container" data-testid="notification-bell">
      <Icon name="notifications" />
      {count > 0 && (
        <span className="absolute right-1 top-1 min-w-[18px] rounded-[9999px] bg-error px-1 text-center text-caption text-on-error" data-testid="notification-count">{count > 99 ? '99+' : count}</span>
      )}
    </Link>
  );
}
