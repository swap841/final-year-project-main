import 'server-only';
/**
 * FILE: src/lib/permissions.ts
 * PURPOSE: Server-side authorisation (second layer after RLS) — session + roles lookup, requireRole, requireSameCollege.
 * TYPE: lib
 * CALLED BY: lib/actions/*, app/api/*, app/(app)/** pages, app/(app)/layout.tsx
 * CALLS: lib/supabase/server → createClient, lib/supabase/admin → createAdminClient
 * EXPORTS: getSession(), requireUser(), requireRole(roles, {collegeId}), requireSameCollege(session, collegeId),
 *          collegeIdsFor(session, roles?), PermissionError, Session type
 * CONTROL FLOW: 1. auth.getClaims() (local JWT verify) → 2. select own active user_roles (RLS: own) → 3. compare with allowed roles / college scope → 4. throw PermissionError
 * SIZE: medium
 */
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ADMIN_ROLES, hasAdminMfa } from '@/lib/mfa';
import type { UserRole, UserRoleRow } from '@/types/database';

export class PermissionError extends Error {
  constructor(message: string, public status = 403) {
    super(message);
  }
}

export type Session = { userId: string; email: string; roles: UserRoleRow[]; roleNames: UserRole[]; verified: boolean };

export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  // Phase 3: getClaims verifies the JWT against the project's cached JWKS (no Auth round trip when the
  // project uses asymmetric signing keys); with a symmetric key it falls back to a server call like getUser().
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  const userId = claims.sub;
  const [{ data: roles }, { data: verified }] = await Promise.all([
    supabase.from('user_roles').select('*').eq('user_id', userId).eq('is_active', true),
    supabase.rpc('is_verified'),
  ]);
  const rows = (roles ?? []) as UserRoleRow[];
  return {
    userId,
    email: (typeof claims.email === 'string' ? claims.email : '').toLowerCase(),
    roles: rows,
    roleNames: Array.from(new Set(rows.map((r) => r.role))),
    verified: verified === true,
  };
});

export async function requireUser(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new PermissionError('Please sign in first.', 401);
  return s;
}

async function univOf(collegeId: string): Promise<string | null> {
  const { data } = await createAdminClient().from('institutions').select('parent_institution_id').eq('id', collegeId).maybeSingle();
  return (data?.parent_institution_id as string | null) ?? null;
}

const COLLEGE_STAFF: UserRole[] = ['COLLEGE_ADMIN', 'FACULTY', 'TPO'];

// Super Admin passes everything; a University Admin also passes college-staff checks for colleges of its university.
// Phase 2 (AUD-03): an admin role needs a second-factor session (aal2) when platform_settings.mfa_enforcement is
// true. This is the server-side gate — middleware also redirects to /mfa, and the RLS helpers (migration 017)
// refuse the admin policies for an aal1 session.
async function assertAdminMfa(roles: UserRole[]): Promise<void> {
  if (!roles.some((r) => ADMIN_ROLES.includes(r))) return;
  if (await hasAdminMfa(roles, await createClient())) return;
  throw new PermissionError('Two-factor authentication is required for admin actions. Open /mfa to set it up.');
}

export async function requireRole(allowed: UserRole[], opts: { collegeId?: string | null } = {}): Promise<Session> {
  const s = await requireUser();
  if (s.roleNames.includes('SUPER_ADMIN')) {
    await assertAdminMfa(['SUPER_ADMIN']);
    return s;
  }
  const roles: UserRole[] = allowed.some((r) => COLLEGE_STAFF.includes(r)) && !allowed.includes('UNIV_ADMIN') ? [...allowed, 'UNIV_ADMIN'] : allowed;
  const matching = s.roles.filter((r) => roles.includes(r.role));
  if (matching.length === 0) throw new PermissionError('You do not have access to this action.');
  await assertAdminMfa(matching.map((r) => r.role));
  if (opts.collegeId) {
    const direct = matching.some((r) => r.college_id === opts.collegeId);
    if (direct) return s;
    if (matching.some((r) => r.role === 'UNIV_ADMIN')) {
      const parent = await univOf(opts.collegeId);
      if (parent && matching.some((r) => r.role === 'UNIV_ADMIN' && r.institution_id === parent)) return s;
    }
    throw new PermissionError('This record belongs to another college.');
  }
  return s;
}

export function collegeIdsFor(s: Session, roles?: UserRole[]): string[] {
  return Array.from(
    new Set(s.roles.filter((r) => (!roles || roles.includes(r.role)) && r.college_id).map((r) => r.college_id as string)),
  );
}

export function requireSameCollege(s: Session, collegeId: string, roles?: UserRole[]): void {
  if (s.roleNames.includes('SUPER_ADMIN')) return;
  if (!collegeIdsFor(s, roles).includes(collegeId)) throw new PermissionError('This record belongs to another college.');
}

export function requireVerified(s: Session): void {
  if (!s.verified) throw new PermissionError('Your account is awaiting verification.');
}
