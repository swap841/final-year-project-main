/**
 * FILE: src/app/(app)/connections/page.tsx
 * PURPOSE: Connections — accepted, received (accept/decline), sent; tabbed and paginated.
 * TYPE: page
 * CALLED BY: sidebar nav, notification url
 * CALLS: lib/permissions → requireUser, lib/supabase/server (connections + users embeds, RLS participants), SocialButtons
 * EXPORTS: default ConnectionsPage
 * CONTROL FLOW: tab → filter (status, side) → range → list
 * SIZE: small
 */
import Link from 'next/link';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Tabs } from '@/components/ui/tabs';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, pageRange } from '@/components/ui/table';
import { RespondButtons } from '@/components/social/SocialButtons';
import { timeAgo } from '@/lib/utils';

const TABS = [{ value: 'connected', label: 'Connected' }, { value: 'received', label: 'Received' }, { value: 'sent', label: 'Sent' }];
type Person = { id: string; name: string | null; headline: string | null; photo_url: string | null };
type Row = { id: string; status: string; created_at: string; sender_id: string; sender: Person | null; receiver: Person | null };

export default async function ConnectionsPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.some((t) => t.value === sp.tab) ? (sp.tab as string) : 'connected';
  const { page, from, to } = pageRange(sp.page);
  const s = await requireUser();
  const supabase = await createClient();
  let q = supabase.from('connections').select('id, status, created_at, sender_id, sender:users!connections_sender_id_fkey(id, name, headline, photo_url), receiver:users!connections_receiver_id_fkey(id, name, headline, photo_url)', { count: 'exact' });
  q = tab === 'connected' ? q.eq('status', 'ACCEPTED') : tab === 'received' ? q.eq('status', 'PENDING').eq('receiver_id', s.userId) : q.eq('status', 'PENDING').eq('sender_id', s.userId);
  const { data, count } = await q.order('created_at', { ascending: false }).range(from, to);
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Connections" />
      <Tabs tabs={TABS} active={tab} basePath="/connections" />
      {rows.length === 0 ? <EmptyState icon="diversity_3" title="Nothing here yet" description="Find people in the directory." action={<Link href="/directory" className="text-secondary underline">Open directory</Link>} /> : (
        <ul className="grid gap-3 md:grid-cols-2" data-testid={`connections-${tab}-list`}>
          {rows.map((c) => {
            const p = c.sender_id === s.userId ? c.receiver : c.sender;
            return (
              <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
                <Link href={`/profile/${p?.id}`} className="flex min-w-0 items-center gap-3"><Avatar name={p?.name} src={p?.photo_url} size={44} /><div className="min-w-0"><p className="truncate font-medium">{p?.name}</p><p className="truncate text-body-sm text-on-surface-variant">{p?.headline ?? timeAgo(c.created_at)}</p></div></Link>
                {tab === 'received' && <RespondButtons connectionId={c.id} />}
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/connections" params={{ tab }} />
    </>
  );
}
