/**
 * FILE: src/app/(public)/jobs/page.tsx
 * PURPOSE: Public jobs board — APPROVED jobs (RLS), search + pagination.
 * TYPE: page
 * CALLED BY: GET /jobs (public), nav
 * CALLS: lib/supabase/server (jobs + institutions embed), components/ui/*
 * EXPORTS: default JobsPage, generateMetadata
 * CONTROL FLOW: searchParams → ilike filter → range → list
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Pagination, pageRange } from '@/components/ui/table';
import { timeAgo } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Jobs from verified alumni', description: 'Openings shared by verified alumni and placement officers.' };
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();
  let q = supabase.from('jobs').select('id, title, company, location, created_at, college:institutions(name)', { count: 'exact' }).eq('status', 'APPROVED');
  // search title, company AND location; the characters that break a PostgREST or-filter are stripped
  const term = sp.q?.replace(/[%_,()]/g, '').trim().slice(0, 60) || null;
  if (term) q = q.or(`title.ilike.%${term}%,company.ilike.%${term}%,location.ilike.%${term}%`);
  const { data, count } = await q.order('created_at', { ascending: false }).range(from, to);
  const rows = (data ?? []) as unknown as { id: string; title: string; company: string; location: string | null; created_at: string; college: { name: string } | null }[];
  return (
    <div className="mx-auto max-w-content px-4 py-10 md:px-8">
      <PageHeader title="Jobs" description="Every opening is reviewed by a placement officer before it appears here." />
      <form className="mb-6 flex gap-2"><Input key={sp.q ?? ''} name="q" defaultValue={sp.q} placeholder="Search title, company or location" aria-label="Search jobs" className="max-w-md" data-testid="jobs-search-input" /><Button type="submit" variant="outline" data-testid="jobs-search-btn">Search</Button></form>
      {rows.length === 0 ? (term
        ? <EmptyState icon="search_off" title={`No jobs match “${term}”`} description="Try another word, or clear the search." action={<Link href="/jobs" className="text-secondary underline" data-testid="jobs-clear-search">Clear search</Link>} />
        : <EmptyState icon="work" title="No jobs yet" description="Approved openings will show up here." />) : (
        <ul className="grid gap-3 md:grid-cols-2" data-testid="jobs-list">
          {rows.map((j) => (
            <li key={j.id}><Link href={`/jobs/${j.id}`} className="block rounded-xl border border-outline-variant bg-surface-container-lowest p-5 transition-colors hover:border-secondary" data-testid={`job-card-${j.id}`}>
              <p className="text-headline-sm">{j.title}</p><p className="text-body-md text-on-surface-variant">{j.company}</p>
              <p className="mt-3 flex flex-wrap gap-3 text-body-sm text-outline">{j.location && <span className="flex items-center gap-1"><Icon name="location_on" className="text-[16px]" />{j.location}</span>}<span>{j.college?.name}</span><span>{timeAgo(j.created_at)}</span></p>
            </Link></li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/jobs" params={{ q: sp.q }} />
    </div>
  );
}
