/**
 * FILE: supabase/migrations/007_photo_posts_matching.sql
 * PURPOSE: Photo posts and mentor matching (returns mentor_id).
 */
alter table public.posts drop constraint if exists posts_image_owner;
alter table public.posts add constraint posts_image_owner
  check (image_path is null or image_path ~ ('^' || author_id::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$'));

drop function if exists public.mentor_matches(int, int);

create function public.mentor_matches(lim int default 20, off int default 0)
returns table (mentor_id uuid, score int, matched text[], same_department boolean, mentor_role public.user_role)
language sql stable security definer set search_path = public as $$
  with me as (
    select s.department_id, s.goals, d.name as dept, i.parent_institution_id as university_id
    from students s
    left join departments d on d.id = s.department_id
    left join institutions i on i.id = s.college_id
    where s.user_id = auth.uid() limit 1
  ), terms as (
    select distinct lower(trim(t)) as t from me, unnest(me.goals || array[me.dept]) as t
    where t is not null and char_length(trim(t)) >= 3
  ), m as (
    select mp.mentor_id, mp.mentor_role, mp.created_at,
      coalesce(array(select a from unnest(mp.areas) as a
        where exists (select 1 from terms where lower(a) like '%' || terms.t || '%' or terms.t like '%' || lower(a) || '%')), '{}') as matched,
      coalesce((select al.department_id = me.department_id from alumni al, me where al.user_id = mp.mentor_id), false) as same_dept
    from mentorship_profiles mp
    join user_roles ur on ur.user_id = mp.mentor_id and ur.is_active
      and ur.role in ('FACULTY','TPO','COLLEGE_ADMIN','ALUMNI')
    join institutions i on i.id = ur.college_id
    cross join me
    where mp.available
      and mp.mentor_id <> auth.uid()
      and i.parent_institution_id = me.university_id
  )
  select m.mentor_id, (cardinality(m.matched) + case when m.same_dept then 2 else 0 end)::int, m.matched, m.same_dept, m.mentor_role
  from m order by 2 desc, m.created_at desc limit lim offset off;
$$;