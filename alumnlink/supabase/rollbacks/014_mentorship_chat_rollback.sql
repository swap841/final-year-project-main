/**
 * FILE: supabase/rollbacks/014_mentorship_chat_rollback.sql
 * PURPOSE: Rollback for 014_mentorship_chat.sql — restores the 011 can_message() (no mentorship branch).
 * TYPE: migration-rollback
 * CALLED BY: owner, manually in the SQL editor — ONLY if 014 has to be undone
 * CALLS: the same helpers as 014
 * EXPORTS: public.can_message(uuid) back to its 011 body
 * CONTROL FLOW: run once; afterwards a mentee again needs an accepted connection to open a chat
 * SIZE: small
 */
create or replace function public.can_message(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select other is not null and other <> auth.uid() and (
    public.is_super_admin()
    or public.is_connected(other)
    or (public.has_role('UNIV_ADMIN') and public.shares_college(other))
    or (public.has_role('COLLEGE_ADMIN') and (
         exists (
           select 1 from public.user_roles ur
           where ur.user_id = other and ur.is_active
             and ur.role in ('UNIV_ADMIN', 'COLLEGE_ADMIN')
             and (ur.college_id = any (public.my_network_college_ids())
                  or ur.institution_id = any (public.my_university_ids())))
         or exists (
           select 1 from public.user_roles ur
           where ur.user_id = other and ur.is_active
             and ur.college_id = any (public.my_college_ids()))))
    or ((public.has_role('FACULTY') or public.has_role('TPO')) and exists (
          select 1 from public.user_roles ur
          where ur.user_id = other and ur.is_active
            and ur.college_id = any (public.my_college_ids())))
  );
$$;
revoke execute on function public.can_message(uuid) from public, anon;
grant execute on function public.can_message(uuid) to authenticated;
