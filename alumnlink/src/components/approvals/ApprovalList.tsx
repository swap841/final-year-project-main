/**
 * FILE: src/components/approvals/ApprovalList.tsx
 * PURPOSE: Server-rendered approval queue for jobs or events of one college, with status tabs and pagination.
 * TYPE: component
 * CALLED BY: college-admin/jobs-approval, college-admin/events-approval, tpo/jobs pages
 * CALLS: lib/supabase/server (jobs/events under RLS is_staff_of_college), components/approvals/ReviewButtons, components/ui/tabs, table
 * EXPORTS: ApprovalList
 * CONTROL FLOW: status tab → range query → cards with Approve/Reject for PENDING
 * SIZE: small
 */
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Tabs } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/display';
import { Pagination, pageRange } from '@/components/ui/table';
import { ReviewButtons } from '@/components/approvals/ReviewButtons';
import { formatDate, formatDateTime } from '@/lib/utils';

const TABS = [{ value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }];

export async function ApprovalList({ kind, collegeId, status, page: pageParam, basePath, detailBase }: { kind: 'job' | 'event'; collegeId: string; status?: string; page?: string; basePath: string; detailBase?: string }) {
  const active = TABS.some((t) => t.value === status) ? (status as string) : 'PENDING';
  const { page, from, to } = pageRange(pageParam);
  const supabase = await createClient();
  const table = kind === 'job' ? 'jobs' : 'events';
  const cols = kind === 'job' ? 'id, title, company, location, status, created_at, author:users!jobs_posted_by_fkey(name)' : 'id, title, location, starts_at, status, created_at, author:users!events_created_by_fkey(name)';
  const { data, count } = await supabase.from(table).select(cols, { count: 'exact' }).eq('college_id', collegeId).eq('status', active).order('created_at', { ascending: false }).range(from, to);
  const rows = (data ?? []) as unknown as { id: string; title: string; company?: string; location: string | null; starts_at?: string; status: string; created_at: string; author: { name: string | null } | null }[];
  return (
    <>
      <Tabs tabs={TABS} active={active} basePath={basePath} param="status" />
      {rows.length === 0 ? <EmptyState icon="task_alt" title={`No ${active.toLowerCase()} ${kind}s`} /> : (
        <ul className="space-y-3" data-testid={`${kind}-approval-list`}>
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
              <div className="min-w-0">
                <p className="text-headline-sm">{detailBase ? <Link href={`${detailBase}/${r.id}`} className="hover:underline">{r.title}</Link> : r.title}</p>
                <p className="text-body-sm text-on-surface-variant">
                  {[r.company, r.location, r.starts_at ? formatDateTime(r.starts_at) : null].filter(Boolean).join(' · ')} — by {r.author?.name ?? 'member'} on {formatDate(r.created_at)}
                </p>
              </div>
              {r.status === 'PENDING' ? <ReviewButtons id={r.id} kind={kind} /> : <StatusBadge status={r.status} />}
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} basePath={basePath} params={{ status: active }} />
    </>
  );
}
