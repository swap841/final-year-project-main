/**
 * FILE: src/app/(app)/tpo/jobs/page.tsx
 * PURPOSE: TPO — job approval queue for own college.
 * TYPE: page
 * CALLED BY: ROLE_HOME.TPO, sidebar
 * CALLS: lib/scope → collegeScope, components/approvals/ApprovalList
 * EXPORTS: default TpoJobsPage
 * CONTROL FLOW: scope → ApprovalList (detail links to /tpo/jobs/[id])
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { ApprovalList } from '@/components/approvals/ApprovalList';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { CollegeSwitcher } from '@/components/admin/CollegeSwitcher';

export default async function TpoJobsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; college?: string }> }) {
  const sp = await searchParams;
  const { collegeId, colleges } = await collegeScope(['TPO', 'COLLEGE_ADMIN'], sp.college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  return (
    <>
      <PageHeader title="Job approvals" description="Review openings posted by alumni before students see them." action={<CollegeSwitcher colleges={colleges} current={collegeId} />} />
      <ApprovalList kind="job" collegeId={collegeId} status={sp.status} page={sp.page} basePath="/tpo/jobs" detailBase="/tpo/jobs" />
    </>
  );
}
