/**
 * FILE: src/app/(app)/college-admin/events-approval/page.tsx
 * PURPOSE: COLLEGE_ADMIN — approve/reject events created by faculty/TPO.
 * TYPE: page
 * CALLED BY: sidebar nav (COLLEGE_ADMIN)
 * CALLS: lib/scope → collegeScope, components/approvals/ApprovalList (kind=event)
 * EXPORTS: default EventsApprovalPage
 * CONTROL FLOW: scope → ApprovalList
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { ApprovalList } from '@/components/approvals/ApprovalList';
import { EmptyState, PageHeader } from '@/components/ui/display';

export default async function EventsApprovalPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; college?: string }> }) {
  const sp = await searchParams;
  const { collegeId } = await collegeScope(['COLLEGE_ADMIN'], sp.college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  return (
    <>
      <PageHeader title="Event approvals" description="Approved public events are listed on the events page." />
      <ApprovalList kind="event" collegeId={collegeId} status={sp.status} page={sp.page} basePath="/college-admin/events-approval" />
    </>
  );
}
