/**
 * FILE: supabase/rollbacks/017_mfa_enforcement_rollback.sql
 * PURPOSE: Rollback for 017_mfa_enforcement.sql — restores the 002 admin helpers and drops the two MFA helpers.
 * TYPE: migration-rollback
 * CALLED BY: owner, manually in the SQL editor — ONLY if 017 has to be undone
 * CALLS: none
 * EXPORTS: is_super_admin(), has_role_in_college(), is_univ_admin_of_college(), is_univ_admin_of() back to 002
 * CONTROL FLOW: run once; afterwards platform_settings.mfa_enforcement has no effect in RLS
 * SIZE: small
 */
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('SUPER_ADMIN');
$$;

create or replace function public.has_role_in_college(r public.user_role, cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = r and college_id = cid and is_active);
$$;

create or replace function public.is_univ_admin_of_college(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from institutions i join user_roles ur on ur.institution_id = i.parent_institution_id
    where i.id = cid and ur.user_id = auth.uid() and ur.role = 'UNIV_ADMIN' and ur.is_active
  );
$$;

create or replace function public.is_univ_admin_of(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'UNIV_ADMIN' and institution_id = uid and is_active);
$$;

drop function if exists public.mfa_required();
drop function if exists public.has_mfa();
