/**
 * FILE: src/app/(app)/events/new/page.tsx
 * PURPOSE: FACULTY / TPO / COLLEGE_ADMIN — create an event (COLLEGE_ADMIN events auto-approve; others go PENDING).
 * TYPE: page
 * CALLED BY: sidebar nav
 * CALLS: lib/scope → collegeScope, ContentForms → EventForm
 * EXPORTS: default NewEventPage
 * CONTROL FLOW: scope → form → createEvent
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { EventForm } from '@/components/jobs/ContentForms';

export default async function NewEventPage() {
  const { colleges } = await collegeScope(['FACULTY', 'TPO', 'COLLEGE_ADMIN']);
  return (
    <>
      <PageHeader title="Create an event" description="Events by faculty and TPOs are approved by the college admin." />
      {colleges.length === 0 ? <EmptyState title="No college linked" /> : <Card><EventForm colleges={colleges} /></Card>}
    </>
  );
}
