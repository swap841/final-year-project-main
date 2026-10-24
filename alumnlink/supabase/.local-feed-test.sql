-- Local-only feed + mentorship RLS smoke test (run after .local-rls-test.sql). Not part of the app.
\set ON_ERROR_STOP on
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('55555555-5555-5555-5555-555555555555', 'alum@example.com', '{"full_name":"Alum D"}');
insert into user_roles (user_id, role, college_id) select '55555555-5555-5555-5555-555555555555', 'ALUMNI', id from institutions where name = 'Demo College of Engineering';
insert into verification_requests (user_id, college_id, status) select '55555555-5555-5555-5555-555555555555', id, 'APPROVED' from institutions where name = 'Demo College of Engineering';

set role authenticated;
-- student (college 1) posts
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
insert into posts (author_id, college_id, body) select auth.uid(), id, 'hello college' from institutions where name = 'Demo College of Engineering';
do $$ begin
  begin insert into posts (author_id, college_id, body) select auth.uid(), id, 'x' from institutions where name = 'Demo Institute of Management'; raise exception 'FAIL: cross-college post';
  exception when insufficient_privilege then raise notice 'OK: cross-college post blocked'; end;
  begin insert into mentorship_requests (student_id, alumni_id) values (auth.uid(), '55555555-5555-5555-5555-555555555555'); raise exception 'FAIL: request to unavailable mentor';
  exception when insufficient_privilege then raise notice 'OK: unavailable mentor blocked'; end;
end $$;
-- alumni (college 1) likes + comments, opens mentoring with cap 1
select set_config('request.jwt.claim.sub', '55555555-5555-5555-5555-555555555555', false);
select 'alum sees post' as check, count(*) from posts;                      -- 1
insert into post_likes (post_id, user_id) select id, auth.uid() from posts;
insert into post_comments (post_id, author_id, body) select id, auth.uid(), 'nice' from posts;
insert into mentorship_profiles (alumni_id, available, max_mentees) values (auth.uid(), true, 1);
-- other college alumni cannot see or like
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
select 'other sees posts/likes/comments' as check, (select count(*) from posts), (select count(*) from post_likes), (select count(*) from post_comments); -- 0 0 0
do $$ begin
  begin insert into post_likes (post_id, user_id) select id, auth.uid() from posts where true; 
    if found then raise exception 'FAIL: other liked'; end if; raise notice 'OK: other cannot like (post invisible)';
  end;
  begin insert into mentorship_profiles (alumni_id, available) values (auth.uid(), true); raise notice 'OK: alumni can open mentoring';
  end;
end $$;
-- student requests
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
insert into mentorship_requests (student_id, alumni_id, message) values (auth.uid(), '55555555-5555-5555-5555-555555555555', 'help pls');
do $$ begin
  begin insert into mentorship_requests (student_id, alumni_id) values (auth.uid(), '44444444-4444-4444-4444-444444444444'); raise exception 'FAIL: cross-network mentor';
  exception when insufficient_privilege then raise notice 'OK: cross-network mentor blocked'; end;
  update mentorship_requests set status = 'ACCEPTED' where student_id = auth.uid();
  if found then raise exception 'FAIL: student self-accepted'; end if; raise notice 'OK: student cannot accept';
end $$;
-- alumni accepts → chat allowed without a connection
select set_config('request.jwt.claim.sub', '55555555-5555-5555-5555-555555555555', false);
update mentorship_requests set status = 'ACCEPTED' where alumni_id = auth.uid();
select 'mentorship conv' as check, public.start_conversation('22222222-2222-2222-2222-222222222222') is not null as ok;
select 'mentor full' as check, public.is_available_mentor(auth.uid()) as available;   -- f (cap 1)
do $$ begin
  begin update mentorship_requests set status = 'DECLINED' where alumni_id = auth.uid();
    if found then raise exception 'FAIL: re-decided'; end if; raise notice 'OK: decided request is final';
  end;
end $$;
-- faculty (staff) can delete comment on college post; student cannot delete others' post
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
delete from post_comments;
select 'staff removed comments' as check, count(*) from post_comments;      -- 0
select set_config('request.jwt.claim.sub', '55555555-5555-5555-5555-555555555555', false);
delete from posts;
select 'alum cannot delete others post' as check, count(*) from posts;      -- 1
