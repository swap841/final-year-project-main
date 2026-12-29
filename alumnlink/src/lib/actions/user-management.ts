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

async function getUsersForCollegeIds(collegeIds: string[]): Promise<UserWithRoles[]> {
  if (collegeIds.length === 0) return [];
  const db = createAdminClient();

  const { data: userRoles } = await db
    .from('user_roles')
    .select('id, user_id, role, college_id, institution_id, department_id, is_active')
    .in('college_id', collegeIds)
    .eq('is_active', true);

  if (!userRoles?.length) return [];

  const userIds = [...new Set(userRoles.map((r) => r.user_id))];

  const [{ data: users }, { data: colleges }, { data: departments }, { data: institutions }] = await Promise.all([
    db.from('users').select('id, email, name, photo_url').in('id', userIds),
    db.from('institutions').select('id, name, parent_institution_id').in('id', collegeIds),
    db.from('departments').select('id, name, college_id').in('college_id', collegeIds),
    db.from('institutions').select('id, name').eq('type', 'UNIVERSITY'),
  ]);

  const userMap = new Map(users?.map((u) => [u.id, u]) ?? []);
  const collegeMap = new Map((colleges ?? []).map((c) => [c.id, c]));
  const deptMap = new Map((departments ?? []).map((d) => [d.id, d]));
  const uniMap = new Map((institutions ?? []).map((i) => [i.id, i]));

  const rolesByUser = new Map<string, UserWithRoles['roles']>();
  for (const r of userRoles) {
    const arr = rolesByUser.get(r.user_id) ?? [];
    arr.push(r);
    rolesByUser.set(r.user_id, arr);
  }

  return userIds.map((uid) => {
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
}

export async function listUsersInScope(input: unknown) {
  return safeAction(async () => {
    const { roleFilter } = z.object({ roleFilter: z.array(z.enum(['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI'])).optional() }).strict().parse(input);
    await requireRole(['SUPER_ADMIN']);
    const db = createAdminClient();

    const { data: allRoles } = await db
      .from('user_roles')
      .select('id, user_id, role, college_id, institution_id, department_id, is_active')
      .eq('is_active', true);

    if (!allRoles?.length) return [];

    const userIds = [...new Set(allRoles.map((r) => r.user_id))];

    const [{ data: users }, { data: colleges }, { data: departments }, { data: institutions }] = await Promise.all([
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
    for (const r of allRoles) {
      const arr = rolesByUser.get(r.user_id) ?? [];
      arr.push(r);
      rolesByUser.set(r.user_id, arr);
    }

    let result = userIds.map((uid) => {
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

    if (roleFilter?.length) {
      result = result.filter((u) => u.roles.some((r) => roleFilter.includes(r.role)));
    }

    return result;
  });
}

export async function listUsersForUniversityAdmin(input: unknown) {
  return safeAction(async () => {
    const { roleFilter, collegeId } = z.object({
      roleFilter: z.array(z.enum(['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI'])).optional(),
      collegeId: uuid.optional(),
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

    let users = await getUsersForCollegeIds(collegeIds);

    if (roleFilter?.length) {
      users = users.filter((u) => u.roles.some((r) => roleFilter.includes(r.role)));
    }

    return users;
  });
}

export async function listUsersForCollegeAdmin(input: unknown) {
  return safeAction(async () => {
    const { roleFilter, collegeId: requestedCollegeId } = z.object({
      roleFilter: z.array(z.enum(['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI'])).optional(),
      collegeId: uuid.optional(),
    }).strict().parse(input);

    const { collegeId } = await (await import('@/lib/scope')).collegeScope(['COLLEGE_ADMIN'], requestedCollegeId);
    if (!collegeId) throw userError('No college assigned.');

    const users = await getUsersForCollegeIds([collegeId]);

    let result = users;
    if (roleFilter?.length) {
      result = result.filter((u) => u.roles.some((r) => roleFilter.includes(r.role)));
    }

    return result;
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