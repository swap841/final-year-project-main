/**
 * FILE: src/app/(app)/jobs/new/page.tsx
 * PURPOSE: ALUMNI / TPO — post a job (goes to approval queue).
 * TYPE: page
 * CALLED BY: sidebar (TPO), dashboard (alumni), /jobs/mine
 * CALLS: lib/scope → collegeScope, components/jobs/ContentForms → JobForm
 * EXPORTS: default NewJobPage
 * CONTROL FLOW: scope colleges → form → createJob
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { JobForm } from '@/components/jobs/ContentForms';

export default async function NewJobPage() {
  const { colleges } = await collegeScope(['ALUMNI', 'TPO', 'COLLEGE_ADMIN']);
  return (
    <>
      <PageHeader title="Post a job" description="A placement officer of your college approves it before students can see it." />
      {colleges.length === 0 ? <EmptyState title="No college linked" /> : <Card><JobForm colleges={colleges} /></Card>}
    </>
  );
}
