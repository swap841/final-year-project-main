/**
 * FILE: src/app/(public)/jobs/page.tsx
 * PURPOSE: Public jobs board — APPROVED jobs, typo-tolerant search (search_jobs RPC) + pagination.
 * TYPE: page
 * CALLED BY: GET /jobs (public), nav
 * CALLS: lib/supabase/server → rpc('search_jobs'), components/search/SearchBox, components/ui/*
 * EXPORTS: default JobsPage, generateMetadata
 * CONTROL FLOW: ?q → search_jobs(q, PAGE_SIZE, offset) → ranked rows + total → list
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { SearchBox } from '@/components/search/SearchBox';
import { Icon } from '@/components/ui/icon';
import { Pagination, pageRange } from '@/components/ui/table';
import { PAGE_SIZE } from '@/lib/constants';
import { timeAgo } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Jobs from verified alumni',
    description: 'Openings shared by verified alumni and placement officers.',
    alternates: { canonical: '/jobs' },
  };
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const { page, from } = pageRange(sp.page);
  const supabase = await createClient();
  const term = sp.q?.replace(/[%_,()]/g, '').trim().slice(0, 60) || null;
  // ranked + typo-tolerant (migration 020): exact prefix → substring → fuzzy similarity
  const { data } = await supabase.rpc('search_jobs', { p_q: term, p_limit: PAGE_SIZE, p_offset: from });
  const rows = (data ?? []) as { id: string; title: string; company: string; location: string | null; created_at: string; college_name: string | null; total: number }[];
  const total = Number(rows[0]?.total ?? 0);
  return (
    <div className="mx-auto max-w-content px-4 py-10 md:px-8">
      <PageHeader title="Jobs" description="Every opening is reviewed by a placement officer before it appears here." />
      <div className="mb-6"><SearchBox basePath="/jobs" defaultValue={sp.q ?? ''} placeholder="Search title, company or location" ariaLabel="Search jobs" testId="jobs-search-input" buttonTestId="jobs-search-btn" /></div>
      {rows.length === 0 ? (term
        ? <EmptyState icon="search_off" title={`No job found for “${term}”`} description="Check the spelling, or try a shorter word." action={<Link href="/jobs" className="text-secondary underline" data-testid="jobs-clear-search">Clear search</Link>} />
        : <EmptyState icon="work" title="No jobs yet" description="Approved openings will show up here." />) : (
        <ul className="grid gap-3 md:grid-cols-2" data-testid="jobs-list">
          {rows.map((j) => (
            <li key={j.id}><Link href={`/jobs/${j.id}`} className="block rounded-xl border border-outline-variant bg-surface-container-lowest p-5 transition-colors hover:border-secondary" data-testid={`job-card-${j.id}`}>
              <p className="text-headline-sm">{j.title}</p><p className="text-body-md text-on-surface-variant">{j.company}</p>
              <p className="mt-3 flex flex-wrap gap-3 text-body-sm text-outline">{j.location && <span className="flex items-center gap-1"><Icon name="location_on" className="text-[16px]" />{j.location}</span>}<span>{j.college_name}</span><span>{timeAgo(j.created_at)}</span></p>
            </Link></li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={total} basePath="/jobs" params={{ q: term ?? undefined }} />
    </div>
  );
}
