import 'server-only';
/**
 * FILE: src/lib/scope.ts
 * PURPOSE: Resolve which college / university an admin page operates on (first in-scope one, or ?college= when allowed).
 * TYPE: lib
 * CALLED BY: college-admin/*, faculty/*, tpo/*, university-admin/* pages
 * CALLS: lib/permissions → requireRole/collegeIdsFor, lib/supabase/admin (institutions)
 * EXPORTS: collegeScope(roles, requested?), universityScope()
 * CONTROL FLOW: requireRole → candidate college ids (direct roles + UNIV_ADMIN → its colleges, SA → all) → pick requested if in list else first → load names
 * SIZE: small
 */
import { collegeIdsFor, requireRole, type Session } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import type { UserRole } from '@/types/database';

export type CollegeScope = { session: Session; collegeId: string | null; colleges: { id: string; name: string }[] };

export async function collegeScope(roles: UserRole[], requested?: string): Promise<CollegeScope> {
  const session = await requireRole(roles);
  const db = createAdminClient();
  let q = db.from('institutions').select('id, name').eq('type', 'COLLEGE').order('name');
  if (!session.roleNames.includes('SUPER_ADMIN')) {
    const direct = collegeIdsFor(session, roles).concat('00000000-0000-0000-0000-000000000000');
    const univIds = session.roles.filter((r) => r.role === 'UNIV_ADMIN' && r.institution_id).map((r) => r.institution_id as string);
    q = univIds.length ? q.or(`id.in.(${direct.join(',')}),parent_institution_id.in.(${univIds.join(',')})`) : q.in('id', direct);
  }
  const { data } = await q.limit(200);
  const colleges = (data ?? []) as { id: string; name: string }[];
  const collegeId = colleges.find((c) => c.id === requested)?.id ?? colleges[0]?.id ?? null;
  return { session, collegeId, colleges };
}

export async function universityScope(): Promise<{ session: Session; universityId: string | null; name: string | null }> {
  const session = await requireRole(['UNIV_ADMIN']);
  const universityId = session.roles.find((r) => r.role === 'UNIV_ADMIN')?.institution_id ?? null;
  if (!universityId) return { session, universityId: null, name: null };
  const { data } = await createAdminClient().from('institutions').select('name').eq('id', universityId).maybeSingle();
  return { session, universityId, name: data?.name ?? null };
}

export async function countOf(table: string, filters: Record<string, string | boolean | string[]>): Promise<number> {
  let q = createAdminClient().from(table).select('*', { count: 'exact', head: true });
  for (const [k, v] of Object.entries(filters)) q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v);
  const { count } = await q;
  return count ?? 0;
}
