'use server';
/**
 * FILE: src/lib/actions/user-management.ts
 * PURPOSE: User management actions for admins — list users in scope, hard delete user (auth + DB).
 * TYPE: server-action
 * CALLED BY: app/(app)/super-admin/users, university-admin/users, college-admin/users pages
 * CALLS: lib/permissions → requireRole/collegeIdsFor, lib/supabase/admin (auth.admin.deleteUser, user_roles, users)
 * EXPORTS: listUsersInScope, deleteUser
 * CONTROL FLOW: validate scope → requireRole → query users with roles → return structured data
 * SIZE: medium
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { safeAction, userError } from '@/lib/action';
import { requireRole, collegeIdsFor } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit } from '@/lib/audit';
import { PAGE_SIZE } from '@/lib/constants';
import type { UserRole } from '@/types/database';

const uuid = z.string().uuid();

export interface UserWithRoles {
  id: string;
  email: string;
  name: string | null;
  photo_url: string | null;
  roles: { id: string; role: UserRole; college_id: string | null; institution_id: string | null; department_id: string | null; is_active: boolean }[];
  college_name: string | null;
  university_name: string | null;
  department_name: string | null;
}

const ROLE_ENUM = ['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI'] as const;
const pageSchema = z.number().int().min(1).max(10_000).optional();

export interface UserPage { users: UserWithRoles[]; total: number; page: number }

/**
 * Phase 3: one page of 20 users. admin_users_page() returns the page of distinct user ids with the role
 * filter applied in SQL (before this, every user in scope was loaded on every page view); the rows for
 * those ids are then loaded in parallel.
 */
async function getUsersPage(collegeIds: string[] | null, roleFilter: UserRole[] | undefined, page: number): Promise<UserPage> {
  const db = createAdminClient();
  const roles = roleFilter?.length ? roleFilter : null;
  const [{ data: pageRows }, { data: total }] = await Promise.all([
    db.rpc('admin_users_page', { p_colleges: collegeIds, p_roles: roles, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE }),
    db.rpc('admin_users_count', { p_colleges: collegeIds, p_roles: roles }),
  ]);
  const userIds = ((pageRows ?? []) as { user_id: string }[]).map((r) => r.user_id);
  const totalCount = Number(total ?? 0);
  if (userIds.length === 0) return { users: [], total: totalCount, page };

  const [{ data: userRoles }, { data: users }, { data: colleges }, { data: departments }, { data: institutions }] = await Promise.all([
    db.from('user_roles').select('id, user_id, role, college_id, institution_id, department_id, is_active').in('user_id', userIds).eq('is_active', true),
    db.from('users').select('id, email, name, photo_url').in('id', userIds),
    db.from('institutions').select('id, name, parent_institution_id').eq('type', 'COLLEGE'),
    db.from('departments').select('id, name, college_id'),
    db.from('institutions').select('id, name').eq('type', 'UNIVERSITY'),
  ]);

  const userMap = new Map(users?.map((u) => [u.id, u]) ?? []);
  const collegeMap = new Map((colleges ?? []).map((c) => [c.id, c]));
  const deptMap = new Map((departments ?? []).map((d) => [d.id, d]));
  const uniMap = new Map((institutions ?? []).map((i) => [i.id, i]));

  const rolesByUser = new Map<string, UserWithRoles['roles']>();
  for (const r of userRoles ?? []) {
    const arr = rolesByUser.get(r.user_id) ?? [];
    arr.push(r);
    rolesByUser.set(r.user_id, arr);
  }

  const mapped: UserWithRoles[] = userIds.map((uid) => {
    const u = userMap.get(uid);
    const roles = rolesByUser.get(uid) ?? [];
    const firstCollegeId = roles[0]?.college_id;
    const college = firstCollegeId ? collegeMap.get(firstCollegeId) : null;
    const uni = college?.parent_institution_id ? uniMap.get(college.parent_institution_id) : null;
    const dept = roles[0]?.department_id ? deptMap.get(roles[0].department_id) : null;

    return {
      id: uid,
      email: u?.email ?? '',
      name: u?.name ?? null,
      photo_url: u?.photo_url ?? null,
      roles,
      college_name: college?.name ?? null,
      university_name: uni?.name ?? null,
      department_name: dept?.name ?? null,
    };
  });

  return { users: mapped, total: totalCount, page };
}

export async function listUsersInScope(input: unknown) {
  return safeAction(async () => {
    const { roleFilter, page } = z.object({ roleFilter: z.array(z.enum(ROLE_ENUM)).optional(), page: pageSchema }).strict().parse(input);
    await requireRole(['SUPER_ADMIN']);
    return getUsersPage(null, roleFilter, page ?? 1);
  });
}

export async function listUsersForUniversityAdmin(input: unknown) {
  return safeAction(async () => {
    const { roleFilter, collegeId, page } = z.object({
      roleFilter: z.array(z.enum(ROLE_ENUM)).optional(),
      collegeId: uuid.optional(),
      page: pageSchema,
    }).strict().parse(input);

    const { universityId } = await (await import('@/lib/scope')).universityScope();
    if (!universityId) throw userError('No university assigned.');

    const db = createAdminClient();

    let collegeIds: string[];
    if (collegeId) {
      const { data: c } = await db.from('institutions').select('id').eq('id', collegeId).eq('parent_institution_id', universityId).maybeSingle();
      if (!c) throw userError('College not in your university.');
      collegeIds = [c.id];
    } else {
      const { data: cols } = await db.from('institutions').select('id').eq('parent_institution_id', universityId).eq('type', 'COLLEGE');
      collegeIds = (cols ?? []).map((c) => c.id);
    }

    return getUsersPage(collegeIds, roleFilter, page ?? 1);
  });
}

export async function listUsersForCollegeAdmin(input: unknown) {
  return safeAction(async () => {
    const { roleFilter, collegeId: requestedCollegeId, page } = z.object({
      roleFilter: z.array(z.enum(ROLE_ENUM)).optional(),
      collegeId: uuid.optional(),
      page: pageSchema,
    }).strict().parse(input);

    const { collegeId } = await (await import('@/lib/scope')).collegeScope(['COLLEGE_ADMIN'], requestedCollegeId);
    if (!collegeId) throw userError('No college assigned.');

    return getUsersPage([collegeId], roleFilter, page ?? 1);
  });
}

export async function deleteUser(input: unknown) {
  return safeAction(async () => {
    const { userId } = z.object({ userId: uuid }).strict().parse(input);

    const db = createAdminClient();
    const me = await requireRole(['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN']);

    const { data: targetRoles } = await db.from('user_roles').select('role, college_id, institution_id, user_id').eq('user_id', userId).eq('is_active', true);

    if (!targetRoles?.length) throw userError('User has no active roles.');

    if (!me.roleNames.includes('SUPER_ADMIN')) {
      const myCollegeIds = new Set(collegeIdsFor(me));
      const myUnivIds = new Set(me.roles.filter((r) => r.role === 'UNIV_ADMIN' && r.institution_id).map((r) => r.institution_id as string));
      // Phase 2 (AUD-02): the caller must cover EVERY active role of the target, not just one college.
      // Before this, a COLLEGE_ADMIN could delete a user who also held a role in another college,
      // which cascaded their roles and profile rows out of that other college.
      const inScope = (r: { role: string; college_id: string | null; institution_id: string | null }): boolean => {
        if (r.role === 'SUPER_ADMIN') return false;
        if (r.college_id) return myCollegeIds.has(r.college_id) || (r.institution_id != null && myUnivIds.has(r.institution_id));
        if (r.institution_id) return myUnivIds.has(r.institution_id);
        return false;
      };
      if (!targetRoles.every(inScope)) {
        throw userError('This user also has a role outside your college or university. Ask a super admin to delete the account.');
      }
    }

    if (targetRoles.some((r) => r.role === 'SUPER_ADMIN')) {
      const { count } = await db.from('user_roles').select('*', { head: true, count: 'exact' }).eq('role', 'SUPER_ADMIN').eq('is_active', true);
      if ((count ?? 0) <= 1) throw userError('Cannot delete the last Super Admin.');
    }

    if (targetRoles.some((r) => r.user_id === me.userId) && !me.roleNames.includes('SUPER_ADMIN')) {
      throw userError('You cannot delete yourself.');
    }

    const { error: authError } = await db.auth.admin.deleteUser(userId);
    if (authError) throw authError;

    await audit(me.userId, 'user.deleted', 'users', userId, { roles: targetRoles.map((r) => r.role) });
    revalidatePath('/super-admin/users');
    revalidatePath('/university-admin/users');
    revalidatePath('/college-admin/users');
    revalidatePath('/college-admin/staff');

    return true;
  });
}