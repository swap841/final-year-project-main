-- Local-only system-scope smoke test for 008 (run on a fresh local DB after stub + 001–008 + seed). Not part of the app.
\set ON_ERROR_STOP on
reset role;
insert into invites (email, role) values ('owner@example.com', 'SUPER_ADMIN');
insert into institutions (name, type) values ('Other University', 'UNIVERSITY');
insert into institutions (name, type, parent_institution_id) select 'Other College', 'COLLEGE', id from institutions where name = 'Other University';
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.com', '{"full_name":"Owner"}'),
  ('22222222-2222-2222-2222-222222222222', 'stud@example.com', '{"full_name":"Stud A"}'),
  ('44444444-4444-4444-4444-444444444444', 'alum@example.com', '{"full_name":"Alum B"}'),
  ('77777777-7777-7777-7777-777777777777', 'far@example.com', '{"full_name":"Far C"}'),
  ('88888888-8888-8888-8888-888888888888', 'ua@example.com', '{"full_name":"Uni Admin"}');
insert into user_roles (user_id, role, college_id) select '22222222-2222-2222-2222-222222222222', 'STUDENT', id from institutions where name = 'Demo College of Engineering';
insert into user_roles (user_id, role, college_id) select '44444444-4444-4444-4444-444444444444', 'ALUMNI', id from institutions where name = 'Demo Institute of Management';
insert into user_roles (user_id, role, college_id) select '77777777-7777-7777-7777-777777777777', 'ALUMNI', id from institutions where name = 'Other College';
insert into user_roles (user_id, role, institution_id) select '88888888-8888-8888-8888-888888888888', 'UNIV_ADMIN', id from institutions where name = 'Demo Technological University';
insert into verification_requests (user_id, college_id, status) select '22222222-2222-2222-2222-222222222222', id, 'APPROVED' from institutions where name = 'Demo College of Engineering';
insert into verification_requests (user_id, college_id, status) select '44444444-4444-4444-4444-444444444444', id, 'PENDING' from institutions where name = 'Demo Institute of Management';
insert into verification_requests (user_id, college_id, status) select '77777777-7777-7777-7777-777777777777', id, 'APPROVED' from institutions where name = 'Other College';

set role authenticated;
select set_config('request.jwt.claim.sub', '88888888-8888-8888-8888-888888888888', false);
update verification_requests set status = 'APPROVED', reviewed_by = auth.uid() where user_id = '44444444-4444-4444-4444-444444444444';
select 'UA approved own-university request' as check, count(*) from verification_requests where status = 'APPROVED' and user_id = '44444444-4444-4444-4444-444444444444'; -- 1
insert into events (college_id, created_by, title, description, starts_at) select id, auth.uid(), 'UA event', 'd', now() + interval '1 day' from institutions where name = 'Demo College of Engineering';
select 'UA event auto-approved' as check, status from events where title = 'UA event'; -- APPROVED

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select 'student sees same-university alumni, not other university' as check,
  (select count(*) from users where id = '44444444-4444-4444-4444-444444444444') as same_uni, (select count(*) from users where id = '77777777-7777-7777-7777-777777777777') as other_uni; -- 1 0
insert into connections (sender_id, receiver_id) values (auth.uid(), '44444444-4444-4444-4444-444444444444');
do $$ begin
  begin insert into connections (sender_id, receiver_id) values (auth.uid(), '77777777-7777-7777-7777-777777777777'); raise exception 'FAIL: other-university connect';
  exception when insufficient_privilege then raise notice 'OK: other-university connect blocked'; end;
  begin insert into jobs (posted_by, college_id, title, company, description) select auth.uid(), id, 'x', 'y', 'd' from institutions where name = 'Demo College of Engineering'; raise exception 'FAIL: student posted job';
  exception when insufficient_privilege then raise notice 'OK: student cannot post jobs'; end;
end $$;
insert into posts (author_id, college_id, body) select auth.uid(), id, 'hello university' from institutions where name = 'Demo College of Engineering';

select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
select 'other-college same-university sees post' as check, count(*) from posts; -- 1
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', false);
select 'other university sees post' as check, count(*) from posts; -- 0

select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select 'owner is super admin' as check, public.is_super_admin();
insert into jobs (posted_by, college_id, title, company, description) select auth.uid(), id, 'SA job', 'Acme', 'd' from institutions where name = 'Other College';
select 'SA job auto-approved' as check, status from jobs where title = 'SA job'; -- APPROVED
update verification_requests set status = 'REJECTED', review_notes = 'test' where user_id = '77777777-7777-7777-7777-777777777777';
select 'SA can review any college' as check, status from verification_requests where user_id = '77777777-7777-7777-7777-777777777777'; -- REJECTED
