/**
 * FILE: src/app/(app)/faculty/verification-queue/page.tsx
 * PURPOSE: FACULTY / COLLEGE_ADMIN — verification requests of the college, tabbed by status, paginated.
 * TYPE: page
 * CALLED BY: ROLE_HOME.FACULTY, sidebar, notification url
 * CALLS: lib/scope → collegeScope, lib/supabase/server (verification_requests RLS + users embed), components/ui/tabs/table
 * EXPORTS: default VerificationQueuePage
 * CONTROL FLOW: scope → status tab → range query → rows link to /faculty/verification/[id]
 * SIZE: small
 */
import Link from 'next/link';
import { collegeScope } from '@/lib/scope';
import { createClient } from '@/lib/supabase/server';
import { Tabs } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/ui/badge';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { CollegeSwitcher } from '@/components/admin/CollegeSwitcher';
import { formatDate } from '@/lib/utils';

const TABS = [{ value: 'PENDING', label: 'Pending' }, { value: 'NEEDS_CORRECTION', label: 'Needs correction' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }];

export default async function VerificationQueuePage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; college?: string }> }) {
  const sp = await searchParams;
  const { collegeId, colleges } = await collegeScope(['FACULTY', 'COLLEGE_ADMIN'], sp.college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  const status = TABS.some((t) => t.value === sp.status) ? (sp.status as string) : 'PENDING';
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();
  const { data, count } = await supabase.from('verification_requests').select('id, status, created_at, submitted_data, user:users!verification_requests_user_id_fkey(name, email, photo_url)', { count: 'exact' })
    .eq('college_id', collegeId).eq('status', status).order('created_at', { ascending: true }).range(from, to);
  const rows = (data ?? []) as unknown as { id: string; status: string; created_at: string; submitted_data: Record<string, string | number | null>; user: { name: string | null; email: string; photo_url: string | null } | null }[];
  return (
    <>
      <PageHeader title="Verification queue" description="Oldest requests first." action={<CollegeSwitcher colleges={colleges} current={collegeId} />} />
      <Tabs tabs={TABS} active={status} basePath="/faculty/verification-queue" param="status" />
      {rows.length === 0 ? <EmptyState icon="verified_user" title="Nothing here" description="New requests appear automatically." /> : (
        <Table testId="verification-table"><thead><tr><Th>Applicant</Th><Th>Type</Th><Th>Batch</Th><Th>Submitted</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <Td><div className="flex items-center gap-3"><Avatar name={r.user?.name} src={r.user?.photo_url} size={32} /><div><p className="font-medium">{String(r.submitted_data.full_name ?? r.user?.name ?? '')}</p><p className="text-body-sm text-on-surface-variant">{r.user?.email}</p></div></div></Td>
              <Td>{String(r.submitted_data.role ?? '—')}</Td><Td>{r.submitted_data.admission_year ?? '—'}–{r.submitted_data.grad_year ?? '—'}</Td><Td>{formatDate(r.created_at)}</Td><Td><StatusBadge status={r.status} /></Td>
              <Td className="text-right"><Link href={`/faculty/verification/${r.id}`} className="text-label-md text-secondary hover:underline" data-testid={`open-verification-${r.id}`}>Open</Link></Td>
            </tr>
          ))}</tbody></Table>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/faculty/verification-queue" params={{ status }} />
    </>
  );
}
