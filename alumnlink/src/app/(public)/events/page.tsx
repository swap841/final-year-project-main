/**
 * FILE: src/app/(public)/events/page.tsx
 * PURPOSE: Public events list — upcoming APPROVED events (RLS: PUBLIC visibility for anon, + own college when signed in).
 * TYPE: page
 * CALLED BY: GET /events
 * CALLS: lib/supabase/server (events + institutions embed)
 * EXPORTS: default EventsPage, generateMetadata
 * CONTROL FLOW: query starts_at >= now → range → cards
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, pageRange } from '@/components/ui/table';
import { formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Events', description: 'Alumni meets, webinars and campus events from verified colleges.' };
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page, from, to } = pageRange((await searchParams).page);
  const supabase = await createClient();
  const { data, count } = await supabase.from('events').select('id, title, location, starts_at, college:institutions(name)', { count: 'exact' })
    .eq('status', 'APPROVED').gte('starts_at', new Date().toISOString()).order('starts_at').range(from, to);
  const rows = (data ?? []) as unknown as { id: string; title: string; location: string | null; starts_at: string; college: { name: string } | null }[];
  return (
    <div className="mx-auto max-w-content px-4 py-10 md:px-8">
      <PageHeader title="Upcoming events" />
      {rows.length === 0 ? <EmptyState icon="event" title="No upcoming events" /> : (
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
      <Pagination page={page} total={count ?? 0} basePath="/events" />
    </div>
  );
}
