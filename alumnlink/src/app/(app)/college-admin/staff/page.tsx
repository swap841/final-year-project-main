/**
 * FILE: src/app/(app)/college-admin/staff/page.tsx
 * PURPOSE: COLLEGE_ADMIN — list staff roles of the college; deactivate/reactivate Faculty and TPO.
 * TYPE: page
 * CALLED BY: sidebar nav (COLLEGE_ADMIN)
 * CALLS: lib/scope → collegeScope, lib/supabase/admin (user_roles + users + departments), components/admin/AdminForms → StaffToggle
 * EXPORTS: default StaffPage
 * CONTROL FLOW: scope → staff rows → table with toggles
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { createAdminClient } from '@/lib/supabase/admin';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/display';
import { StatusBadge } from '@/components/ui/badge';
import { Table, Td, Th } from '@/components/ui/table';
import { StaffToggle } from '@/components/admin/AdminForms';
import { CollegeSwitcher } from '@/components/admin/CollegeSwitcher';
import { ROLE_LABELS } from '@/lib/constants';
import type { UserRole } from '@/types/database';

type Row = { id: string; role: UserRole; is_active: boolean; user: { name: string | null; email: string; photo_url: string | null } | null; department: { name: string } | null };

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ college?: string }> }) {
  const { collegeId, colleges } = await collegeScope(['COLLEGE_ADMIN'], (await searchParams).college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  const { data } = await createAdminClient().from('user_roles').select('id, role, is_active, user:users(name, email, photo_url), department:departments(name)')
    .eq('college_id', collegeId).in('role', ['COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI']).order('role');
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Staff" description="Removing access takes effect on the person's next request." action={<CollegeSwitcher colleges={colleges} current={collegeId} />} />
      {rows.length === 0 ? <EmptyState icon="badge" title="No staff yet" description="Invite faculty and placement officers." /> : (
        <Table testId="staff-table"><thead><tr><Th>Name</Th><Th>Role</Th><Th>Department</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <Td><div className="flex items-center gap-3"><Avatar name={r.user?.name} src={r.user?.photo_url} size={32} /><div><p className="font-medium">{r.user?.name ?? '—'}</p><p className="text-body-sm text-on-surface-variant">{r.user?.email}</p></div></div></Td>
              <Td>{ROLE_LABELS[r.role]}</Td><Td>{r.department?.name ?? '—'}</Td><Td><StatusBadge status={r.is_active ? 'ACTIVE' : 'REVOKED'} /></Td>
              <Td className="text-right">{r.role !== 'COLLEGE_ADMIN' && <StaffToggle roleId={r.id} active={r.is_active} />}</Td>
            </tr>
          ))}</tbody></Table>
      )}
    </>
  );
}