/**
 * FILE: supabase/migrations/006_feed_mentorship.sql
 * PURPOSE: Tighten feed and mentorship (student → available same-network mentor, accepted mentorship can open a chat).
 */
create or replace function public.can_see_post(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_verified() and exists (
    select 1 from posts p where p.id = pid and (p.college_id = any (public.my_college_ids()) or public.is_super_admin()));
$$;

create or replace function public.can_moderate_post(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from posts p where p.id = pid and (p.author_id = auth.uid() or public.is_staff_of_college(p.college_id)));
$$;

drop policy if exists likes_select on public.post_likes;
drop policy if exists likes_insert on public.post_likes;
drop policy if exists comments_select on public.post_comments;
drop policy if exists comments_insert on public.post_comments;
drop policy if exists comments_delete on public.post_comments;
create policy likes_select on public.post_likes for select using (public.can_see_post(post_id));
create policy likes_insert on public.post_likes for insert with check (user_id = auth.uid() and public.can_see_post(post_id));
create policy comments_select on public.post_comments for select using (public.can_see_post(post_id));
create policy comments_insert on public.post_comments for insert with check (author_id = auth.uid() and public.can_see_post(post_id));
create policy comments_delete on public.post_comments for delete using (author_id = auth.uid() or public.can_moderate_post(post_id));

-- Drop the trigger first so we can replace its function cleanly.
drop trigger if exists mentorship_guard on public.mentorship_requests;

drop function if exists public.is_available_mentor(uuid);
drop function if exists public.has_mentorship(uuid);
drop function if exists public.mentorship_guard();

create function public.is_available_mentor(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from mentorship_profiles mp where mp.mentor_id = mid and mp.available
      and (select count(*) from mentorship_requests r where r.mentor_id = mid and r.status = 'ACCEPTED') < mp.max_mentees);
$$;

create function public.has_mentorship(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from mentorship_requests where status = 'ACCEPTED'
    and ((student_id = auth.uid() and mentor_id = other) or (mentor_id = auth.uid() and student_id = other)));
$$;

drop policy if exists mr_insert on public.mentorship_requests;
drop policy if exists mr_update on public.mentorship_requests;
drop policy if exists mr_delete on public.mentorship_requests;
create policy mr_insert on public.mentorship_requests for insert with check (
  student_id = auth.uid() and mentor_id <> auth.uid() and status = 'PENDING' and public.is_verified()
  and public.has_role('STUDENT') and public.shares_college(mentor_id) and public.is_available_mentor(mentor_id));
create policy mr_update on public.mentorship_requests for update
  using (mentor_id = auth.uid() and status = 'PENDING')
  with check (mentor_id = auth.uid() and status in ('ACCEPTED','DECLINED'));
create policy mr_delete on public.mentorship_requests for delete using (student_id = auth.uid() and status = 'PENDING');

create function public.mentorship_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.student_id <> old.student_id or new.mentor_id <> old.mentor_id or new.message is distinct from old.message then
    raise exception 'mentorship request fields are immutable';
  end if;
  if new.status = 'ACCEPTED' and old.status <> 'ACCEPTED' and (
    select count(*) from mentorship_requests where mentor_id = new.mentor_id and status = 'ACCEPTED'
  ) >= coalesce((select max_mentees from mentorship_profiles where mentor_id = new.mentor_id), 0) then
    raise exception 'mentee limit reached';
  end if;
  return new;
end $$;

create trigger mentorship_guard before update on public.mentorship_requests
  for each row execute function public.mentorship_guard();

-- Accepted connections OR accepted mentorships may open a 1:1 chat.
create or replace function public.start_conversation(other_user uuid) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not (public.is_connected(other_user) or public.has_mentorship(other_user)) then
    raise exception 'You can only message accepted connections or mentors';
  end if;
  select m1.conversation_id into cid from conversation_members m1
    join conversation_members m2 on m2.conversation_id = m1.conversation_id
    where m1.user_id = auth.uid() and m2.user_id = other_user limit 1;
  if cid is not null then return cid; end if;
  insert into conversations default values returning id into cid;
  insert into conversation_members(conversation_id, user_id) values (cid, auth.uid()), (cid, other_user);
  return cid;
end $$;