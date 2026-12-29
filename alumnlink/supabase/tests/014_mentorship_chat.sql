-- SQL test for supabase/migrations/014_mentorship_chat.sql (Phase 1: accepted mentee can open a chat).
-- Run on vanilla Postgres after: .local-stub.sql, migrations 001-014, seed.sql.
--   psql -f supabase/.local-stub.sql -f migrations/... -f seed.sql -f supabase/tests/014_mentorship_chat.sql
-- Any FAIL line is a failing test; the file stops on the first SQL error.
\set ON_ERROR_STOP on

-- one student, three alumni (accepted mentor, pending mentor, stranger) — all in the same demo college
insert into auth.users (id, email, raw_user_meta_data) values
  ('b0000000-0000-0000-0000-000000000001', 'mentee-1@example.com', '{"full_name":"Mentee One"}'),
  ('b0000000-0000-0000-0000-000000000002', 'mentor-1@example.com', '{"full_name":"Mentor One"}'),
  ('b0000000-0000-0000-0000-000000000003', 'mentor-pending@example.com', '{"full_name":"Mentor Pending"}'),
  ('b0000000-0000-0000-0000-000000000004', 'stranger-1@example.com', '{"full_name":"Stranger One"}');

insert into user_roles (user_id, role, college_id)
select v.uid::uuid, v.role::public.user_role, i.id
from (values
  ('b0000000-0000-0000-0000-000000000001', 'STUDENT'),
  ('b0000000-0000-0000-0000-000000000002', 'ALUMNI'),
  ('b0000000-0000-0000-0000-000000000003', 'ALUMNI'),
  ('b0000000-0000-0000-0000-000000000004', 'ALUMNI')
) as v(uid, role)
cross join institutions i
where i.name = 'Demo College of Engineering';

insert into students (user_id, college_id)
select 'b0000000-0000-0000-0000-000000000001', id from institutions where name = 'Demo College of Engineering';

insert into alumni (user_id, college_id)
select v.uid::uuid, i.id
from (values ('b0000000-0000-0000-0000-000000000002'),
             ('b0000000-0000-0000-0000-000000000003'),
             ('b0000000-0000-0000-0000-000000000004')) as v(uid)
cross join institutions i
where i.name = 'Demo College of Engineering';

-- one ACCEPTED mentorship (mentor 2) and one PENDING request (mentor 3); no connection anywhere
insert into mentorship_requests (student_id, mentor_id, status) values
  ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'ACCEPTED'),
  ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', 'PENDING');

set role authenticated;

-- the mentee
select set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-000000000001', false);
do $$ begin
  if not public.can_message('b0000000-0000-0000-0000-000000000002') then
    raise exception 'FAIL: an accepted mentee cannot message the mentor';
  end if;
  raise notice 'OK 014: accepted mentee can message the mentor';

  if public.can_message('b0000000-0000-0000-0000-000000000003') then
    raise exception 'FAIL: a PENDING mentorship lets the mentee message the mentor';
  end if;
  raise notice 'OK 014: PENDING mentorship is still blocked';

  if public.can_message('b0000000-0000-0000-0000-000000000004') then
    raise exception 'FAIL: a stranger can be messaged without a connection or a mentorship';
  end if;
  raise notice 'OK 014: stranger is still blocked';
end $$;

-- the Message button on /mentorship calls start_conversation(); it must now succeed
do $$
declare cid uuid;
begin
  cid := public.start_conversation('b0000000-0000-0000-0000-000000000002');
  if cid is null then raise exception 'FAIL: start_conversation returned no conversation'; end if;
  raise notice 'OK 014: start_conversation opened %', cid;
end $$;

-- the mentor can answer
select set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-000000000002', false);
do $$ begin
  if not public.can_message('b0000000-0000-0000-0000-000000000001') then
    raise exception 'FAIL: the mentor cannot message the mentee back';
  end if;
  raise notice 'OK 014: mentor can message the mentee';
end $$;
reset role;

-- cleanup
delete from public.mentorship_requests where student_id = 'b0000000-0000-0000-0000-000000000001';
delete from public.conversations c
where exists (
  select 1 from public.conversation_members m
  where m.conversation_id = c.id
    and m.user_id in ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002')
);
delete from public.alumni where user_id in ('b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000004');
delete from public.students where user_id = 'b0000000-0000-0000-0000-000000000001';
delete from public.user_roles where user_id in ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000004');
delete from public.users where id in ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000004');
delete from auth.users where id in ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000004');

select 'DONE 014_mentorship_chat' as result;
