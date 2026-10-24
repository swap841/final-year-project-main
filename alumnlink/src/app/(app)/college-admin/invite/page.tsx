/**
 * FILE: src/app/(app)/college-admin/invite/page.tsx
 * PURPOSE: COLLEGE_ADMIN — invite Faculty, TPOs, Students, and Alumni.
 * TYPE: page
 * CALLED BY: sidebar nav (COLLEGE_ADMIN)
 * CALLS: lib/scope → collegeScope, lib/supabase/server (departments), components/invites/InviteForm, InviteTable
 * EXPORTS: default CollegeInvitePage
 * CONTROL FLOW: scope → departments → form + invites list
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { InviteForm } from '@/components/invites/InviteForm';
import { InviteTable } from '@/components/invites/InviteTable';

export default async function CollegeInvitePage() {
  const { colleges } = await collegeScope(['COLLEGE_ADMIN']);
  if (colleges.length === 0) return <EmptyState title="No college assigned" />;
  const supabase = await createClient();
  const { data } = await supabase.from('departments').select('id, name, college_id').in('college_id', colleges.map((c) => c.id)).order('name');
  const departments = (data ?? []).map((d) => ({ id: d.id as string, name: d.name as string, collegeId: d.college_id as string }));
  return (
    <>
      <PageHeader title="Invite staff & students" description="Faculty verify students and alumni; Placement Officers approve job posts. You can also invite students and alumni by email." />
      <Card className="mb-6"><InviteForm roles={['FACULTY', 'TPO', 'STUDENT', 'ALUMNI']} scopes={colleges} scopeLabel="College" departments={departments} /></Card>
      <InviteTable roles={['FACULTY', 'TPO', 'STUDENT', 'ALUMNI']} />
    </>
  );
}
