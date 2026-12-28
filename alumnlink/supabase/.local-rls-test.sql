-- Local-only RLS smoke test (run after .local-stub.sql + migrations + seed). Not part of the app.
\set ON_ERROR_STOP on
insert into invites (email, role) values ('owner@example.com', 'SUPER_ADMIN');
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'Owner@example.com', '{"full_name":"Owner"}'),
  ('22222222-2222-2222-2222-222222222222', 'stud@example.com', '{"full_name":"Stud A"}'),
  ('33333333-3333-3333-3333-333333333333', 'fac@example.com', '{"full_name":"Fac B"}'),
  ('44444444-4444-4444-4444-444444444444', 'other@example.com', '{"full_name":"Other C"}');
select 'invite attached' as check, role from user_roles where user_id = '11111111-1111-1111-1111-111111111111';
-- faculty + student in college 1, other student in college 2
insert into user_roles (user_id, role, college_id) select '33333333-3333-3333-3333-333333333333', 'FACULTY', id from institutions where name = 'Demo College of Engineering';
insert into user_roles (user_id, role, college_id) select '22222222-2222-2222-2222-222222222222', 'STUDENT', id from institutions where name = 'Demo College of Engineering';
insert into user_roles (user_id, role, college_id) select '44444444-4444-4444-4444-444444444444', 'ALUMNI', id from institutions where name = 'Demo Institute of Management';
insert into verification_requests (user_id, college_id, status) select '22222222-2222-2222-2222-222222222222', id, 'APPROVED' from institutions where name = 'Demo College of Engineering';
insert into verification_requests (user_id, college_id, status) select '44444444-4444-4444-4444-444444444444', id, 'APPROVED' from institutions where name = 'Demo Institute of Management';

set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select set_config('request.jwt.claim.role', 'authenticated', false);
select 'student sees users' as check, count(*) from users;            -- self + faculty (same college) = 2
select 'student sees roles' as check, count(*) from user_roles;       -- own + same-college = 2
select 'is_verified' as check, public.is_verified();
do $$ begin
  begin insert into user_roles (user_id, role) values (auth.uid(), 'SUPER_ADMIN'); raise exception 'FAIL: self-assigned role';
  exception when insufficient_privilege then raise notice 'OK: user_roles insert blocked'; end;
  begin insert into connections (sender_id, receiver_id) values (auth.uid(), '44444444-4444-4444-4444-444444444444'); raise exception 'FAIL: cross-college connect';
  exception when insufficient_privilege then raise notice 'OK: cross-college connection blocked'; end;
  begin update verification_requests set status = 'APPROVED' where user_id = auth.uid(); 
    if found then raise exception 'FAIL: applicant updated own verification'; end if; raise notice 'OK: applicant cannot update verification';
  end;
end $$;
insert into connections (sender_id, receiver_id) values (auth.uid(), '33333333-3333-3333-3333-333333333333');
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
update connections set status = 'ACCEPTED' where receiver_id = auth.uid();
select 'conv' as check, public.start_conversation('22222222-2222-2222-2222-222222222222') is not null as ok;
insert into messages (conversation_id, sender_id, body) select conversation_id, auth.uid(), 'hi' from conversation_members where user_id = auth.uid();
select 'fac inbox' as check, count(*) from my_conversations();
insert into jobs (posted_by, college_id, title, company, description, status) select auth.uid(), id, 't', 'c', 'd', 'APPROVED' from institutions where name = 'Demo College of Engineering' and false;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
select 'other sees convo msgs' as check, count(*) from messages;      -- 0
select 'other sees users' as check, count(*) from users;              -- self only = 1
insert into jobs (posted_by, college_id, title, company, description, status) select auth.uid(), id, 'Dev', 'Acme', 'desc', 'APPROVED' from institutions where name = 'Demo Institute of Management';
select 'job forced status' as check, status from jobs;
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select 'anon stats' as check, public_stats();
select 'anon jobs visible' as check, count(*) from jobs;              -- 0 (PENDING)
do $$ begin
  begin perform * from directory_search(null, null, 20, 0); raise exception 'FAIL: anon directory allowed';
  exception when insufficient_privilege then raise notice 'OK: anon directory blocked (012)'; end;
end $$;
