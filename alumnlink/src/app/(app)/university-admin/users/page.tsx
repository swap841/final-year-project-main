/**
 * FILE: src/app/(app)/university-admin/users/page.tsx
 * PURPOSE: UNIV_ADMIN — list users in own university's colleges; deactivate/delete College Admin, Student, Alumni.
 * TYPE: page
 * CALLED BY: sidebar nav (UNIV_ADMIN → Users)
 * CALLS: lib/actions/user-management → listUsersForUniversityAdmin, deleteUser, lib/actions/admin → setRoleActive, components/admin/AdminForms → StaffToggle, DeleteButton, CollegeSwitcher
 * EXPORTS: default UnivUsersPage
 * CONTROL FLOW: universityScope → list users in university colleges → table with filters
 * SIZE: medium
 */
import { universityScope } from '@/lib/scope';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/display';
import { StaffToggle } from '@/components/admin/AdminForms';
import { DeleteButton } from '@/components/admin/AdminForms';
import { CollegeSwitcher } from '@/components/admin/CollegeSwitcher';
import { ROLE_LABELS } from '@/lib/constants';
import type { UserRole } from '@/types/database';
import { listUsersForUniversityAdmin } from '@/lib/actions/user-management';

const ALLOWED_ROLES: UserRole[] = ['COLLEGE_ADMIN', 'STUDENT', 'ALUMNI'];

export default async function UnivUsersPage({ searchParams }: { searchParams: Promise<{ college?: string; role?: string; page?: string }> }) {
  const { universityId, name } = await universityScope();
  if (!universityId) return <EmptyState title="No university assigned" />;

  const sp = await searchParams;
  const { college: collegeId, role } = sp;
  const { page } = pageRange(sp.page);
  const roleFilter = role ? [role as UserRole] : undefined;
  const result = await listUsersForUniversityAdmin({ roleFilter, collegeId, page });
  const users = result.ok ? result.data.users : [];
  const total = result.ok ? result.data.total : 0;

  const db = createAdminClient();
  const { data: allColleges } = await db.from('institutions').select('id, name').eq('parent_institution_id', universityId).eq('type', 'COLLEGE').order('name');
  const colleges = (allColleges ?? []) as { id: string; name: string }[];


  return (
    <>
      <PageHeader
        title="Users"
        description={`Manage College Admins, Students, and Alumni across ${name ?? 'your university'}.`}
        action={<CollegeSwitcher colleges={colleges} current={collegeId ?? null} />}
      />
      <Card className="mb-6">
        <div className="flex flex-wrap gap-2">
          <a href={`/university-admin/users${collegeId ? `?college=${collegeId}` : ''}`} className={`px-3 py-1 rounded-full text-sm ${!role ? 'bg-primary text-on-primary' : 'bg-surface-container-highest'}`}>
            All
          </a>
          {ALLOWED_ROLES.map((r) => (
            <a
              key={r}
              href={`/university-admin/users?role=${r}${collegeId ? `&college=${collegeId}` : ''}`}
              className={`px-3 py-1 rounded-full text-sm ${role === r ? 'bg-primary text-on-primary' : 'bg-surface-container-highest'}`}
            >
              {ROLE_LABELS[r]}
            </a>
          ))}
        </div>
      </Card>
      {users.length === 0 ? (
        <EmptyState icon="people" title="No users found" description={role ? `No ${ROLE_LABELS[role as UserRole]}s in this scope` : 'No users in your university colleges yet.'} />
      ) : (
        <Table testId="univ-admin-users-table">
          <thead>
            <tr>
              <Th>User</Th>
              <Th>Roles</Th>
              <Th>College</Th>
              <Th>Department</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} src={u.photo_url} size={32} />
                    <div>
                      <Link href={`/profile/${u.id}`} className="font-medium hover:underline">{u.name ?? '—'}</Link>
                      <p className="text-body-sm text-on-surface-variant">{u.email}</p>
                    </div>
                  </div>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {u.roles
                      .filter((r) => ALLOWED_ROLES.includes(r.role))
                      .map((r) => (
                        <Badge key={r.id} tone={r.is_active ? 'verified' : 'pill'} className="text-xs">
                          {ROLE_LABELS[r.role]}
                        </Badge>
                      ))}
                  </div>
                </Td>
                <Td>{u.college_name ?? '—'}</Td>
                <Td>{u.department_name ?? '—'}</Td>
                <Td className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {u.roles
                      .filter((r) => ALLOWED_ROLES.includes(r.role))
                      .map((r) => (
                        <StaffToggle key={r.id} roleId={r.id} active={r.is_active} />
                      ))}
                    {u.roles.some((r) => ALLOWED_ROLES.includes(r.role)) && (
                      <DeleteButton
                        id={u.id}
                        kind="user"
                        label={`${u.name ?? u.email} (${u.roles.filter((r) => ALLOWED_ROLES.includes(r.role)).map((r) => ROLE_LABELS[r.role]).join(', ')})`}
                      />
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination page={page} total={total} basePath="/university-admin/users" params={{ role, college: collegeId }} />
    </>
  );
}