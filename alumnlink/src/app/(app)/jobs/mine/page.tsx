/**
 * FILE: src/app/(app)/jobs/mine/page.tsx
 * PURPOSE: ALUMNI / TPO — my job posts with status; close approved ones.
 * TYPE: page
 * CALLED BY: sidebar (ALUMNI), JobForm redirect
 * CALLS: lib/permissions → requireRole, lib/supabase/server (jobs posted_by = me), ContentForms → CloseJobButton
 * EXPORTS: default MyJobsPage
 * CONTROL FLOW: query own jobs (paged) → list
 * SIZE: small
 */
import Link from 'next/link';
import { requireRole } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { StatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Pagination, pageRange } from '@/components/ui/table';
import { CloseJobButton } from '@/components/jobs/ContentForms';
import { formatDate } from '@/lib/utils';

export default async function MyJobsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const s = await requireRole(['ALUMNI', 'TPO']);
  const { page, from, to } = pageRange((await searchParams).page);
  const supabase = await createClient();
  const { data, count } = await supabase.from('jobs').select('id, title, company, status, created_at', { count: 'exact' }).eq('posted_by', s.userId).order('created_at', { ascending: false }).range(from, to);
  const rows = data ?? [];
  return (
    <>
      <PageHeader title="My job posts" action={<Link href="/jobs/new" className={buttonVariants()} data-testid="post-job-link">Post a job</Link>} />
      {rows.length === 0 ? <EmptyState icon="work" title="No posts yet" description="Share an opening at your company with your juniors." /> : (
        <ul className="space-y-3" data-testid="my-jobs-list">
          {rows.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
              <div><Link href={`/jobs/${j.id}`} className="text-headline-sm hover:underline">{j.title}</Link><p className="text-body-sm text-on-surface-variant">{j.company} · {formatDate(j.created_at)}</p></div>
              <div className="flex items-center gap-2"><StatusBadge status={j.status} />{j.status === 'APPROVED' && <CloseJobButton jobId={j.id} />}</div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/jobs/mine" />
    </>
  );
}
