/**
 * FILE: supabase/migrations/008_system_scope.sql
 * PURPOSE: System-wide hierarchy rules — university-wide networking and admin powers.
 */
create or replace function public.my_university_ids() returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct u), '{}') from (
    select institution_id as u from user_roles where user_id = auth.uid() and is_active and role = 'UNIV_ADMIN' and institution_id is not null
    union
    select i.parent_institution_id from institutions i where i.id = any (public.my_college_ids()) and i.parent_institution_id is not null
  ) s;
$$;

create or replace function public.my_network_college_ids() returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from institutions
  where type = 'COLLEGE' and (id = any (public.my_college_ids()) or parent_institution_id = any (public.my_university_ids()));
$$;

create or replace function public.shares_college(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles where user_id = other and is_active
      and (college_id = any (public.my_network_college_ids()) or institution_id = any (public.my_university_ids())));
$$;

create or replace function public.can_see_post(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_verified() and exists (
    select 1 from posts p where p.id = pid and (p.college_id = any (public.my_network_college_ids()) or public.is_super_admin()));
$$;

drop policy if exists posts_select on public.posts;
drop policy if exists posts_insert on public.posts;
create policy posts_select on public.posts for select using (
  public.is_verified() and (college_id = any (public.my_network_college_ids()) or public.is_super_admin()));
create policy posts_insert on public.posts for insert with check (
  author_id = auth.uid() and public.is_verified() and (college_id = any (public.my_college_ids()) or public.is_super_admin()));

drop policy if exists students_select on public.students;
drop policy if exists alumni_select on public.alumni;
create policy students_select on public.students for select using (
  user_id = auth.uid() or public.is_staff_of_college(college_id) or (public.is_verified() and college_id = any (public.my_network_college_ids())));
create policy alumni_select on public.alumni for select using (
  user_id = auth.uid() or public.is_staff_of_college(college_id) or (public.is_verified() and college_id = any (public.my_network_college_ids())));

drop policy if exists roles_select_scope on public.user_roles;
create policy roles_select_scope on public.user_roles for select using (
  public.is_super_admin()
  or (college_id is not null and public.is_staff_of_college(college_id))
  or (institution_id is not null and public.is_univ_admin_of(institution_id))
  or (public.is_verified() and (college_id = any (public.my_network_college_ids()) or institution_id = any (public.my_university_ids()))));

drop policy if exists vr_select on public.verification_requests;
drop policy if exists vr_update on public.verification_requests;
create policy vr_select on public.verification_requests for select using (
  user_id = auth.uid() or public.is_super_admin() or public.is_univ_admin_of_college(college_id)
  or public.has_role_in_college('FACULTY', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id));
create policy vr_update on public.verification_requests for update
  using (public.is_super_admin() or public.is_univ_admin_of_college(college_id)
    or public.has_role_in_college('FACULTY', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id))
  with check ((public.is_super_admin() or public.is_univ_admin_of_college(college_id)
    or public.has_role_in_college('FACULTY', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id)) and user_id <> auth.uid());

drop policy if exists jobs_insert on public.jobs;
drop policy if exists jobs_update_review on public.jobs;
create policy jobs_insert on public.jobs for insert with check (
  posted_by = auth.uid() and public.is_verified()
  and (public.has_role_in_college('ALUMNI', college_id) or public.is_staff_of_college(college_id)));
create policy jobs_update_review on public.jobs for update
  using (public.is_super_admin() or public.is_univ_admin_of_college(college_id)
    or public.has_role_in_college('TPO', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id))
  with check (public.is_super_admin() or public.is_univ_admin_of_college(college_id)
    or public.has_role_in_college('TPO', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id));

drop policy if exists events_insert on public.events;
drop policy if exists events_update_review on public.events;
create policy events_insert on public.events for insert with check (created_by = auth.uid() and public.is_staff_of_college(college_id));
create policy events_update_review on public.events for update
  using (public.is_super_admin() or public.is_univ_admin_of_college(college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id))
  with check (public.is_super_admin() or public.is_univ_admin_of_college(college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id));

drop policy if exists ann_select on public.announcements;
drop policy if exists ann_write on public.announcements;
create policy ann_select on public.announcements for select using (college_id = any (public.my_network_college_ids()) or public.is_super_admin());
create policy ann_write on public.announcements for all
  using (public.is_staff_of_college(college_id))
  with check (author_id = auth.uid() and public.is_staff_of_college(college_id));

-- Admins' own jobs/events skip the approval queue.
create or replace function public.force_pending_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if public.is_super_admin() or public.is_univ_admin_of_college(new.college_id) or public.has_role_in_college('COLLEGE_ADMIN', new.college_id) then
    new.status := 'APPROVED';
    if tg_table_name = 'jobs' then new.reviewed_by := auth.uid(); new.reviewed_at := now(); end if;
  elsif tg_table_name = 'jobs' then
    new.status := 'PENDING'; new.reviewed_by := null; new.reviewed_at := null;
  else
    new.status := 'PENDING';
  end if;
  return new;
end $$;

grant execute on function public.my_network_college_ids() to authenticated;
grant execute on function public.my_college_ids() to authenticated;