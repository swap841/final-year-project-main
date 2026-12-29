/**
 * FILE: src/lib/mfa.ts
 * PURPOSE: TOTP MFA gate for the admin roles, behind the platform_settings flag 'mfa_enforcement'.
 * TYPE: lib
 * CALLED BY: lib/permissions.ts (requireRole), middleware.ts, app/(app)/mfa/page.tsx
 * CALLS: lib/supabase/admin (the flag), supabase.auth.mfa.getAuthenticatorAssuranceLevel (AAL of this session)
 * EXPORTS: ADMIN_ROLES, isMfaEnforced(), assuranceLevel(supabase), hasAdminMfa(roles, supabase)
 * CONTROL FLOW: 1. flag off → hasAdminMfa true (nothing changes) → 2. role is not an admin role → true
 *               → 3. session aal === 'aal2' → true, else false (caller redirects / throws)
 * SIZE: small
 * NOTE: the flag is read with the service role and cached 60 s per instance. The RLS layer uses the same
 *       flag through public.mfa_required() (migration 017).
 */
import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import type { UserRole } from '@/types/database';

export const ADMIN_ROLES: UserRole[] = ['SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN'];

let flag: { value: boolean; at: number } | null = null;

export async function isMfaEnforced(): Promise<boolean> {
  if (flag && Date.now() - flag.at < 60_000) return flag.value;
  try {
    const { data } = await createAdminClient().from('platform_settings').select('value').eq('key', 'mfa_enforcement').maybeSingle();
    const v = data?.value;
    const value = v === true || v === 'true' || v === 'on';
    flag = { value, at: Date.now() };
    return value;
  } catch {
    return false;
  }
}

export async function assuranceLevel(supabase: SupabaseClient): Promise<'aal1' | 'aal2' | null> {
  try {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return (data?.currentLevel as 'aal1' | 'aal2' | undefined) ?? null;
  } catch {
    return null;
  }
}

/** true when this session may act in an admin role: not an admin role, or MFA not enforced, or AAL2. */
export async function hasAdminMfa(roles: UserRole[], supabase: SupabaseClient): Promise<boolean> {
  if (!roles.some((r) => ADMIN_ROLES.includes(r))) return true;
  if (!(await isMfaEnforced())) return true;
  return (await assuranceLevel(supabase)) === 'aal2';
}
