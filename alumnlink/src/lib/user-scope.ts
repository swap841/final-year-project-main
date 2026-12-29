/**
 * FILE: src/lib/user-scope.ts
 * PURPOSE: The pure rule for "may this admin delete that user?" (Phase 2, AUD-02): every active role of the
 *          target must be covered by the caller's colleges or university. Kept free of imports so it can be
 *          unit-tested without a database.
 * TYPE: lib
 * CALLED BY: lib/actions/user-management.ts → deleteUser
 * CALLS: none
 * EXPORTS: rolesInScope(targetRoles, { collegeIds, universityIds }): boolean, RoleScope
 * CONTROL FLOW: 1. SUPER_ADMIN role in the target → false → 2. role with a college → caller has that college
 *               or the university the role belongs to → 3. role with only a university → caller has it
 * SIZE: small
 */
export type RoleScope = { role: string; college_id: string | null; institution_id: string | null };

export function rolesInScope(
  targetRoles: RoleScope[],
  scope: { collegeIds: Iterable<string>; universityIds: Iterable<string> },
): boolean {
  if (targetRoles.length === 0) return false;
  const colleges = new Set(scope.collegeIds);
  const universities = new Set(scope.universityIds);
  return targetRoles.every((r) => {
    if (r.role === 'SUPER_ADMIN') return false;
    if (r.college_id) return colleges.has(r.college_id) || (r.institution_id !== null && universities.has(r.institution_id));
    if (r.institution_id) return universities.has(r.institution_id);
    return false;
  });
}
