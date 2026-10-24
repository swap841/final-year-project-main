/**
 * FILE: src/app/(app)/notifications/page.tsx
 * PURPOSE: Notification centre — paged list (newest first), unread highlight, mark-all-read.
 * TYPE: page
 * CALLED BY: NotificationBell, sidebar
 * CALLS: lib/permissions → requireUser, lib/supabase/server (notifications RLS own), SocialButtons → MarkAllReadButton
 * EXPORTS: default NotificationsPage
 * CONTROL FLOW: range query → list with links to payload.url (internal paths only)
 * SIZE: small
 */
import Link from 'next/link';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, pageRange } from '@/components/ui/table';
import { MarkAllReadButton } from '@/components/social/SocialButtons';
import { safeNextPath, timeAgo } from '@/lib/utils';
import type { Notification } from '@/types/database';

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const s = await requireUser();
  const { page, from, to } = pageRange((await searchParams).page);
  const supabase = await createClient();
  const { data, count } = await supabase.from('notifications').select('*', { count: 'exact' }).eq('user_id', s.userId).order('created_at', { ascending: false }).range(from, to);
  const rows = (data ?? []) as Notification[];
  return (
    <>
      <PageHeader title="Notifications" action={rows.some((n) => !n.is_read) ? <MarkAllReadButton /> : null} />
      {rows.length === 0 ? <EmptyState icon="notifications" title="You're all caught up" /> : (
        <ul className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface-container-lowest" data-testid="notifications-list">
          {rows.map((n) => (
            <li key={n.id}><Link href={safeNextPath(n.payload.url) ?? '/notifications'} className={`flex items-start gap-3 p-4 hover:bg-surface-container-low ${n.is_read ? '' : 'bg-secondary-container/10'}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-[9999px] ${n.is_read ? 'bg-transparent' : 'bg-secondary'}`} aria-hidden />
              <div className="min-w-0 flex-1"><p className="font-medium">{n.payload.title ?? n.type}</p>{n.payload.body && <p className="text-body-sm text-on-surface-variant">{n.payload.body}</p>}</div>
              <span className="text-caption text-outline">{timeAgo(n.created_at)}</span>
            </Link></li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/notifications" />
    </>
  );
}
