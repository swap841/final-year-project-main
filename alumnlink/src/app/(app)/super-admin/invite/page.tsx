/**
 * FILE: src/app/(app)/super-admin/invite/page.tsx
 * PURPOSE: SUPER_ADMIN — add any user (University Admin, College Admin, Faculty, TPO, Student, Alumni) anywhere and see sent invites.
 * TYPE: page
 * CALLED BY: sidebar nav (SUPER_ADMIN → Add staff)
 * CALLS: lib/permissions → requireRole, lib/supabase/server (universities, colleges, departments), components/invites/InviteForm, InviteTable
 * EXPORTS: default SuperAdminInvitePage
 * CONTROL FLOW: requireRole → load universities + colleges + departments → form + list
 * SIZE: small
 */
import { requireRole } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/display';
import { InviteForm } from '@/components/invites/InviteForm';
import { InviteTable } from '@/components/invites/InviteTable';

type Opt = { id: string; name: string };

export default async function SuperAdminInvitePage() {
  await requireRole(['SUPER_ADMIN']);
  const supabase = await createClient();
  const [{ data: unis }, { data: cols }, { data: depts }] = await Promise.all([
    supabase.from('institutions').select('id, name').eq('type', 'UNIVERSITY').order('name').limit(500),
    supabase.from('institutions').select('id, name').eq('type', 'COLLEGE').order('name').limit(1000),
    supabase.from('departments').select('id, name, college_id').order('name').limit(5000),
  ]);
  const departments = ((depts ?? []) as { id: string; name: string; college_id: string }[]).map((d) => ({ id: d.id, name: d.name, collegeId: d.college_id }));
  return (
    <>
      <PageHeader title="Add staff" description="Add anyone by their Google email. People who already signed in get the role right away; others get it the first time they sign in." />
      <Card className="mb-6">
        <InviteForm roles={['UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI']} scopes={(unis ?? []) as Opt[]} colleges={(cols ?? []) as Opt[]} scopeLabel="University" departments={departments} />
      </Card>
      <InviteTable roles={['UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI']} />
    </>
  );
}