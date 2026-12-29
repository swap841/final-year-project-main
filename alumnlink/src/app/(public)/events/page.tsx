/**
 * FILE: src/app/(public)/events/page.tsx
 * PURPOSE: Public events list — upcoming APPROVED events with a search box (title / location).
 * TYPE: page
 * CALLED BY: GET /events
 * CALLS: lib/supabase/server (events + institutions embed)
 * EXPORTS: default EventsPage, generateMetadata
 * CONTROL FLOW: ?q → or(title,location ilike) → starts_at >= now → range → cards → Pagination
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Pagination, pageRange } from '@/components/ui/table';
import { formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Events', description: 'Alumni meets, webinars and campus events from verified colleges.' };
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const term = sp.q?.replace(/[%_,()]/g, '').trim().slice(0, 60) || null;
  const supabase = await createClient();
  let query = supabase.from('events').select('id, title, location, starts_at, college:institutions(name)', { count: 'exact' })
    .eq('status', 'APPROVED').gte('starts_at', new Date().toISOString());
  if (term) query = query.or(`title.ilike.%${term}%,location.ilike.%${term}%`);
  const { data, count } = await query.order('starts_at').range(from, to);
  const rows = (data ?? []) as unknown as { id: string; title: string; location: string | null; starts_at: string; college: { name: string } | null }[];
  return (
    <div className="mx-auto max-w-content px-4 py-10 md:px-8">
      <PageHeader title="Upcoming events" />
      <form className="mb-6 flex gap-2"><Input key={sp.q ?? ''} name="q" defaultValue={sp.q} placeholder="Search title or location" aria-label="Search events" className="max-w-md" data-testid="events-search-input" /><Button type="submit" variant="outline" data-testid="events-search-btn">Search</Button></form>
      {rows.length === 0 ? (term
        ? <EmptyState icon="search_off" title={`No events match “${term}”`} description="Try another word, or clear the search." action={<Link href="/events" className="text-secondary underline" data-testid="events-clear-search">Clear search</Link>} />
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
                <div className="min-w-0"><p className="text-headline-sm">{e.title}</p><p className="text-body-sm text-on-surface-variant">{formatDateTime(e.starts_at)}</p><p className="truncate text-body-sm text-outline">{[e.location, e.college?.name].filter(Boolean).join(' · ')}</p></div>
              </Link></li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/events" params={{ q: sp.q }} />
    </div>
  );
}
