/**
 * FILE: src/app/(app)/messages/page.tsx
 * PURPOSE: Inbox — conversations with last message and live unread counts (my_conversations(), one page of 20).
 * TYPE: page
 * CALLED BY: sidebar nav
 * CALLS: lib/permissions → requireUser, lib/supabase/server → rpc my_conversations(p_limit, p_offset) + my_conversations_count
 * EXPORTS: default MessagesPage
 * CONTROL FLOW: ?page → RPC page + count → list → link to /messages/[id] → Pagination
 * SIZE: small
 */
import Link from 'next/link';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/display';
import { buttonVariants } from '@/components/ui/button';
import { timeAgo } from '@/lib/utils';
import { Pagination, pageRange } from '@/components/ui/table';
import { PAGE_SIZE } from '@/lib/constants';

type Row = { conversation_id: string; last_message_at: string | null; other_id: string; other_name: string | null; other_photo: string | null; last_body: string | null; unread: number };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireUser();
  const { page, from } = pageRange((await searchParams).page);
  const supabase = await createClient();
  const [{ data }, { data: total }] = await Promise.all([
    supabase.rpc('my_conversations', { p_limit: PAGE_SIZE, p_offset: from }),
    supabase.rpc('my_conversations_count'),
  ]);
  const rows = (data ?? []) as Row[];
  const totalCount = Number(total ?? 0);
  return (
    <>
      <PageHeader title="Messages" />
      {rows.length === 0 ? <EmptyState icon="chat" title="No conversations yet" description="Open a connection's profile and tap Message." action={<Link href="/connections" className={buttonVariants({ variant: 'outline' })}>My connections</Link>} /> : (
        <ul className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface-container-lowest" data-testid="inbox-list">
          {rows.map((c) => (
            <li key={c.conversation_id}><Link href={`/messages/${c.conversation_id}`} className="flex items-center gap-3 p-4 hover:bg-surface-container-low" data-testid={`inbox-item-${c.conversation_id}`}>
              <Avatar name={c.other_name} src={c.other_photo} size={44} />
              <div className="min-w-0 flex-1"><p className={`truncate ${Number(c.unread) > 0 ? 'font-semibold' : ''}`}>{c.other_name}</p><p className="truncate text-body-sm text-on-surface-variant">{c.last_body ?? 'No messages yet'}</p></div>
              <div className="text-right">{c.last_message_at && <p className="text-caption text-outline">{timeAgo(c.last_message_at)}</p>}{Number(c.unread) > 0 && <span className="mt-1 inline-block rounded-[9999px] bg-secondary px-2 text-caption text-on-secondary">{c.unread}</span>}</div>
            </Link></li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={totalCount} basePath="/messages" />
    </>
  );
}
