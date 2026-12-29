/**
 * FILE: supabase/migrations/017_mfa_enforcement.sql
 * PURPOSE: Phase 2 (AUD-03) — TOTP MFA enforcement for the admin roles, at the database layer.
 *          Two helpers plus a gate inside the four admin helpers every admin RLS policy already calls.
 *          Behind a flag: platform_settings key 'mfa_enforcement' = true. Absent / false → nothing changes.
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 016, in order
 * CALLS: auth.jwt() ->> 'aal' (Supabase Auth sets aal1/aal2 on the access token), public.platform_settings
 * EXPORTS: public.mfa_required(), public.has_mfa(); gated is_super_admin(), has_role_in_college(),
 *          is_univ_admin_of_college(), is_univ_admin_of()
 * CONTROL FLOW: flag on + admin role + session aal < aal2 → the admin helper returns false → every admin
 *               policy denies. flag off → the 002 behaviour, unchanged.
 *               rollback: supabase/rollbacks/017_mfa_enforcement_rollback.sql
 *               test: supabase/tests/017_mfa_enforcement.sql
 * SIZE: small
 * NOTE: a FACULTY / TPO / STUDENT / ALUMNI session is never gated — only SUPER_ADMIN, UNIV_ADMIN, COLLEGE_ADMIN.
 */

-- Is MFA enforcement switched on? platform_settings.mfa_enforcement = true
create or replace function public.mfa_required() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.platform_settings where key = 'mfa_enforcement'), 'false'::jsonb) = 'true'::jsonb;
$$;

-- Did this session complete a second factor? Supabase Auth puts aal1 / aal2 in the access token.
create or replace function public.has_mfa() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

-- ---------------------------------------------------------------------------
-- The four admin helpers gain: AND (MFA is not required OR this session is aal2)
-- ---------------------------------------------------------------------------
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('SUPER_ADMIN') and (not public.mfa_required() or public.has_mfa());
$$;

create or replace function public.has_role_in_college(r public.user_role, cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = r and college_id = cid and is_active)
     and (r not in ('SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN') or not public.mfa_required() or public.has_mfa());
$$;

create or replace function public.is_univ_admin_of_college(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from institutions i join user_roles ur on ur.institution_id = i.parent_institution_id
    where i.id = cid and ur.user_id = auth.uid() and ur.role = 'UNIV_ADMIN' and ur.is_active
  ) and (not public.mfa_required() or public.has_mfa());
$$;

create or replace function public.is_univ_admin_of(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'UNIV_ADMIN' and institution_id = uid and is_active)
     and (not public.mfa_required() or public.has_mfa());
$$;

grant execute on function public.mfa_required() to authenticated, anon;
grant execute on function public.has_mfa() to authenticated, anon;
