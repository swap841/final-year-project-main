/**
 * FILE: src/app/(public)/events/page.tsx
 * PURPOSE: Public events list — upcoming APPROVED events, typo-tolerant search (search_events RPC).
 * TYPE: page
 * CALLED BY: GET /events
 * CALLS: lib/supabase/server (events + institutions embed)
 * EXPORTS: default EventsPage, generateMetadata
 * CONTROL FLOW: ?q → search_events(q, PAGE_SIZE, offset) → ranked rows + total → cards → Pagination
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { SearchBox } from '@/components/search/SearchBox';
import { PAGE_SIZE } from '@/lib/constants';
import { Pagination, pageRange } from '@/components/ui/table';
import { formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Events',
    description: 'Alumni meets, webinars and campus events from verified colleges.',
    alternates: { canonical: '/events' },
  };
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const sp = await searchParams;
  const { page, from } = pageRange(sp.page);
  const term = sp.q?.replace(/[%_,()]/g, '').trim().slice(0, 60) || null;
  const supabase = await createClient();
  // ranked + typo-tolerant (migration 020); the RPC applies the same visibility rule as events_select
  const { data } = await supabase.rpc('search_events', { p_q: term, p_limit: PAGE_SIZE, p_offset: from });
  const rows = (data ?? []) as { id: string; title: string; location: string | null; starts_at: string; college_name: string | null; total: number }[];
  const total = Number(rows[0]?.total ?? 0);
  return (
    <div className="mx-auto max-w-content px-4 py-10 md:px-8">
      <PageHeader title="Upcoming events" />
      <div className="mb-6"><SearchBox basePath="/events" defaultValue={sp.q ?? ''} placeholder="Search title or location" ariaLabel="Search events" testId="events-search-input" buttonTestId="events-search-btn" /></div>
      {rows.length === 0 ? (term
        ? <EmptyState icon="search_off" title={`No event found for “${term}”`} description="Check the spelling, or try a shorter word." action={<Link href="/events" className="text-secondary underline" data-testid="events-clear-search">Clear search</Link>} />
        : <EmptyState icon="event" title="No upcoming events" />) : (
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3" data-testid="events-list">
          {rows.map((e) => {
            const d = new Date(e.starts_at);
            return (
              <li key={e.id}><Link href={`/events/${e.id}`} className="flex gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-5 hover:border-secondary" data-testid={`event-card-${e.id}`}>
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary text-on-primary">
                  <span className="text-caption uppercase">{d.toLocaleString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' })}</span>
                  <span className="text-headline-sm">{d.toLocaleString('en-IN', { day: '2-digit', timeZone: 'Asia/Kolkata' })}</span>
                </div>
                <div className="min-w-0"><p className="text-headline-sm">{e.title}</p><p className="text-body-sm text-on-surface-variant">{formatDateTime(e.starts_at)}</p><p className="truncate text-body-sm text-outline">{[e.location, e.college_name].filter(Boolean).join(' · ')}</p></div>
              </Link></li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={total} basePath="/events" params={{ q: term ?? undefined }} />
    </div>
  );
}
