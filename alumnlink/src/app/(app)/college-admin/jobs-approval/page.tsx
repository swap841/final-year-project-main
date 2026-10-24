/**
 * FILE: src/app/(app)/college-admin/jobs-approval/page.tsx
 * PURPOSE: COLLEGE_ADMIN — approve/reject job posts of the college.
 * TYPE: page
 * CALLED BY: sidebar nav (COLLEGE_ADMIN), college-admin/stats quick link
 * CALLS: lib/scope → collegeScope, components/approvals/ApprovalList (kind=job)
 * EXPORTS: default JobsApprovalPage
 * CONTROL FLOW: scope → ApprovalList
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { ApprovalList } from '@/components/approvals/ApprovalList';
import { EmptyState, PageHeader } from '@/components/ui/display';

export default async function JobsApprovalPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; college?: string }> }) {
  const sp = await searchParams;
  const { collegeId } = await collegeScope(['COLLEGE_ADMIN'], sp.college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  return (
    <>
      <PageHeader title="Job approvals" description="Approved jobs appear on the public jobs board." />
      <ApprovalList kind="job" collegeId={collegeId} status={sp.status} page={sp.page} basePath="/college-admin/jobs-approval" detailBase="/tpo/jobs" />
    </>
  );
}
