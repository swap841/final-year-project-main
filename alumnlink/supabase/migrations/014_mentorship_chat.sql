/**
 * FILE: supabase/migrations/014_mentorship_chat.sql
 * PURPOSE: Phase 1 — an ACCEPTED mentorship lets the student and the mentor open a 1:1 chat.
 *          The 011 can_message() allowed a STUDENT/ALUMNI to message only an accepted CONNECTION, so the
 *          "Message" button on /mentorship (shown for an ACCEPTED request) failed with
 *          "You cannot start a conversation with this user".
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 013, in order
 * CALLS: public.is_super_admin(), public.is_connected(), public.has_role(), public.shares_college(),
 *        public.my_college_ids(), public.my_network_college_ids(), public.my_university_ids()
 * EXPORTS: public.can_message(uuid) replacement — same signature, same grants as 011
 * CONTROL FLOW: applied once → start_conversation() now passes for an accepted mentorship;
 *               rollback: 014_mentorship_chat_rollback.sql; test: supabase/tests/014_mentorship_chat.sql
 * SIZE: small
 */

-- The 011 body, unchanged, with ONE extra branch: an ACCEPTED mentorship_requests row between the
-- caller and `other` (in either direction). PENDING and DECLINED do not count.
create or replace function public.can_message(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select other is not null and other <> auth.uid() and (
    public.is_super_admin()
    or public.is_connected(other)
    or exists (
      select 1 from public.mentorship_requests mr
      where mr.status = 'ACCEPTED'
        and ((mr.student_id = auth.uid() and mr.mentor_id = other)
          or (mr.mentor_id = auth.uid() and mr.student_id = other))
    )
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
