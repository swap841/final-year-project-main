/**
 * FILE: src/app/(app)/college-admin/users/page.tsx
 * PURPOSE: COLLEGE_ADMIN — list users in own college; deactivate/delete Faculty, TPO, Student, Alumni.
 * TYPE: page
 * CALLED BY: sidebar nav (COLLEGE_ADMIN → Users)
 * CALLS: lib/actions/user-management → listUsersForCollegeAdmin, deleteUser, lib/actions/admin → setRoleActive, components/admin/AdminForms → StaffToggle, DeleteButton, CollegeSwitcher
 * EXPORTS: default CollegeUsersPage
 * CONTROL FLOW: collegeScope → list users in college → table with filters
 * SIZE: medium
 */
import { collegeScope } from '@/lib/scope';
import Link from 'next/link';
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
import { listUsersForCollegeAdmin } from '@/lib/actions/user-management';

const ALLOWED_ROLES: UserRole[] = ['FACULTY', 'TPO', 'STUDENT', 'ALUMNI'];

export default async function CollegeUsersPage({ searchParams }: { searchParams: Promise<{ college?: string; role?: string; page?: string }> }) {
  const sp = await searchParams;
  const { collegeId, colleges } = await collegeScope(['COLLEGE_ADMIN'], sp.college);
  if (!collegeId) return <EmptyState title="No college assigned" />;

  const { page } = pageRange(sp.page);
  const role = sp.role;
  const roleFilter = role ? [role as UserRole] : undefined;
  const result = await listUsersForCollegeAdmin({ roleFilter, collegeId, page });
  const users = result.ok ? result.data.users : [];
  const total = result.ok ? result.data.total : 0;

  return (
    <>
      <PageHeader title="Users" description="Manage Faculty, TPOs, Students, and Alumni in your college." action={<CollegeSwitcher colleges={colleges} current={collegeId} />} />
      <Card className="mb-6">
        <div className="flex flex-wrap gap-2">
          <a href={`/college-admin/users${collegeId ? `?college=${collegeId}` : ''}`} className={`px-3 py-1 rounded-full text-sm ${!role ? 'bg-primary text-on-primary' : 'bg-surface-container-highest'}`}>
            All
          </a>
          {ALLOWED_ROLES.map((r) => (
            <a
              key={r}
              href={`/college-admin/users?role=${r}${collegeId ? `&college=${collegeId}` : ''}`}
              className={`px-3 py-1 rounded-full text-sm ${role === r ? 'bg-primary text-on-primary' : 'bg-surface-container-highest'}`}
            >
              {ROLE_LABELS[r]}
            </a>
          ))}
        </div>
      </Card>
      {users.length === 0 ? (
        <EmptyState icon="people" title="No users found" description={role ? `No ${ROLE_LABELS[role as UserRole]}s in this college` : 'No users in this college yet.'} />
      ) : (
        <Table testId="college-admin-users-table">
          <thead>
            <tr>
              <Th>User</Th>
              <Th>Roles</Th>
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
      <Pagination page={page} total={total} basePath="/college-admin/users" params={{ role, college: collegeId }} />
    </>
  );
}