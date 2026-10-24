/**
 * FILE: src/app/(app)/university-admin/invite/page.tsx
 * PURPOSE: UNIV_ADMIN — invite College Admins, Students, and Alumni for colleges in own university.
 * TYPE: page
 * CALLED BY: sidebar nav (UNIV_ADMIN)
 * CALLS: lib/scope → universityScope, lib/supabase/server (colleges), components/invites/InviteForm, InviteTable
 * EXPORTS: default UnivInvitePage
 * CONTROL FLOW: scope → colleges → form + list
 * SIZE: small
 */
import { universityScope } from '@/lib/scope';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { InviteForm } from '@/components/invites/InviteForm';
import { InviteTable } from '@/components/invites/InviteTable';

export default async function UnivInvitePage() {
  const { universityId } = await universityScope();
  if (!universityId) return <EmptyState title="No university assigned" />;
  const supabase = await createClient();
  const { data } = await supabase.from('institutions').select('id, name').eq('parent_institution_id', universityId).order('name').limit(500);
  return (
    <>
      <PageHeader title="Invite users" description="Invite College Admins, Students, and Alumni. They join on first Google sign-in or via emailed link." />
      <Card className="mb-6">{data?.length ? <InviteForm roles={['COLLEGE_ADMIN', 'STUDENT', 'ALUMNI']} scopes={data} scopeLabel="College" /> : <EmptyState title="Add a college first" />}</Card>
      <InviteTable roles={['COLLEGE_ADMIN', 'STUDENT', 'ALUMNI']} />
    </>
  );
}