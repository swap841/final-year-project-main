/**
 * FILE: src/app/(app)/super-admin/users/page.tsx
 * PURPOSE: SUPER_ADMIN — list all users on platform with role filters; deactivate or hard-delete any user.
 * TYPE: page
 * CALLED BY: sidebar nav (SUPER_ADMIN → Users)
 * CALLS: lib/actions/user-management → listUsersInScope, deleteUser, lib/actions/admin → setRoleActive, components/admin/AdminForms → StaffToggle, DeleteButton
 * EXPORTS: default SuperAdminUsersPage
 * CONTROL FLOW: listUsersInScope → table with role badges, college/university, actions (toggle/delete)
 * SIZE: medium
 */
import { requireRole } from '@/lib/permissions';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/display';
import { StaffToggle } from '@/components/admin/AdminForms';
import { DeleteButton } from '@/components/admin/AdminForms';
import { ROLE_LABELS, STAFF_ROLES } from '@/lib/constants';
import type { UserRole } from '@/types/database';
import { listUsersInScope } from '@/lib/actions/user-management';

export default async function SuperAdminUsersPage({ searchParams }: { searchParams: Promise<{ role?: string; page?: string }> }) {
  await requireRole(['SUPER_ADMIN']);
  const sp = await searchParams;
  const role = sp.role;
  const { page } = pageRange(sp.page);
  const roleFilter = role ? [role as UserRole] : undefined;
  const result = await listUsersInScope({ roleFilter, page });
  const users = result.ok ? result.data.users : [];
  const total = result.ok ? result.data.total : 0;
  const allRoles = [...STAFF_ROLES, ...(['STUDENT', 'ALUMNI'] as UserRole[])].sort((a, b) => STAFF_ROLES.indexOf(a) - STAFF_ROLES.indexOf(b));

  return (
    <>
      <PageHeader title="All users" description="Manage every account on the platform. Deactivate removes access immediately; Delete removes the account entirely." />
      <Card className="mb-6">
        <div className="flex flex-wrap gap-2">
          <a href="/super-admin/users" className={`px-3 py-1 rounded-full text-sm ${!role ? 'bg-primary text-on-primary' : 'bg-surface-container-highest'}`}>All</a>
          {allRoles.map((r) => (
            <a key={r} href={`/super-admin/users?role=${r}`} className={`px-3 py-1 rounded-full text-sm ${role === r ? 'bg-primary text-on-primary' : 'bg-surface-container-highest'}`}>
              {ROLE_LABELS[r]}
            </a>
          ))}
        </div>
      </Card>
      {users.length === 0 ? (
        <EmptyState icon="people" title="No users found" description={role ? `No users with role ${ROLE_LABELS[role as UserRole]}` : 'No users on the platform yet.'} />
      ) : (
        <Table testId="super-admin-users-table">
          <thead>
            <tr>
              <Th>User</Th>
              <Th>Roles</Th>
              <Th>College / University</Th>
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
                    {u.roles.map((r) => (
                      <Badge key={r.id} tone={r.is_active ? 'verified' : 'pill'} className="text-xs">
                        {ROLE_LABELS[r.role]}
                      </Badge>
                    ))}
                  </div>
                </Td>
                <Td>
                  {u.university_name && <p className="text-body-sm">{u.university_name}</p>}
                  {u.college_name && <p className="font-medium">{u.college_name}</p>}
                </Td>
                <Td>{u.department_name ?? '—'}</Td>
                <Td className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {u.roles
                      .filter((r) => r.role !== 'SUPER_ADMIN')
                      .map((r) => (
                        <StaffToggle key={r.id} roleId={r.id} active={r.is_active} />
                      ))}
                    {u.roles.some((r) => r.role !== 'SUPER_ADMIN') && (
                      <DeleteButton
                        id={u.id}
                        kind="user"
                        label={`${u.name ?? u.email} (${u.roles.map((r) => ROLE_LABELS[r.role]).join(', ')})`}
                      />
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination page={page} total={total} basePath="/super-admin/users" params={{ role }} />
    </>
  );
}