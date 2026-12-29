-- SQL test for supabase/migrations/016_rls_tightening.sql (AUD-21, AUD-22).
-- Run on vanilla Postgres after: .local-stub.sql, migrations 001-016, seed.sql.
--   psql -f supabase/.local-stub.sql -f migrations/... -f seed.sql -f supabase/tests/016_rls_tightening.sql
-- Any FAIL line is a failing test; the file stops on the first SQL error.
\set ON_ERROR_STOP on

-- student A (college 1), student B (college 2), and a super admin
insert into auth.users (id, email, raw_user_meta_data) values
  ('c0000000-0000-0000-0000-000000000001', 'rl-sa@example.com', '{"full_name":"RL Student A"}'),
  ('c0000000-0000-0000-0000-000000000002', 'rl-sb@example.com', '{"full_name":"RL Student B"}'),
  ('c0000000-0000-0000-0000-000000000003', 'rl-root@example.com', '{"full_name":"RL Super"}');

insert into user_roles (user_id, role, college_id)
select 'c0000000-0000-0000-0000-000000000001', 'STUDENT', id from institutions where name = 'Demo College of Engineering';
insert into user_roles (user_id, role, college_id)
select 'c0000000-0000-0000-0000-000000000002', 'STUDENT', id from institutions where name = 'Demo Institute of Management';
insert into user_roles (user_id, role) values ('c0000000-0000-0000-0000-000000000003', 'SUPER_ADMIN');

insert into students (user_id, college_id)
select 'c0000000-0000-0000-0000-000000000001', id from institutions where name = 'Demo College of Engineering';
insert into students (user_id, college_id)
select 'c0000000-0000-0000-0000-000000000002', id from institutions where name = 'Demo Institute of Management';

insert into verification_requests (user_id, college_id, status)
select 'c0000000-0000-0000-0000-000000000001', id, 'APPROVED' from institutions where name = 'Demo College of Engineering';
insert into verification_requests (user_id, college_id, status)
select 'c0000000-0000-0000-0000-000000000002', id, 'APPROVED' from institutions where name = 'Demo Institute of Management';

-- one post per college, one like and one comment each
insert into posts (id, author_id, college_id, body)
select 'd0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', id, 'post college 1'
from institutions where name = 'Demo College of Engineering';
insert into posts (id, author_id, college_id, body)
select 'd0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', id, 'post college 2'
from institutions where name = 'Demo Institute of Management';

insert into post_likes (post_id, user_id) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002');

insert into post_comments (post_id, author_id, body) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'comment college 1'),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'comment college 2');

insert into platform_settings (key, value) values ('landing_testimonial', '{"quote":"test"}') on conflict (key) do nothing;

-- ---------------------------------------------------------------- student A (college 1)
set role authenticated;
select set_config('request.jwt.claim.sub', 'c0000000-0000-0000-0000-000000000001', false);

do $$
declare n int;
begin
  select count(*) into n from public.post_likes;
  if n <> 1 then raise exception 'FAIL: student A sees % likes (expected 1 — own college only)', n; end if;
  raise notice 'OK 016: post_likes scoped to the college (A sees %)', n;

  select count(*) into n from public.post_comments;
  if n <> 1 then raise exception 'FAIL: student A sees % comments (expected 1 — own college only)', n; end if;
  raise notice 'OK 016: post_comments scoped to the college (A sees %)', n;

  select count(*) into n from public.platform_settings;
  if n <> 0 then raise exception 'FAIL: a student can read platform_settings (% rows)', n; end if;
  raise notice 'OK 016: platform_settings hidden from a student';
end $$;

-- a like on the other college's post must be refused
do $$ begin
  begin
    insert into public.post_likes (post_id, user_id) values ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001');
    raise exception 'FAIL: student A liked a post of another college';
  exception when insufficient_privilege then raise notice 'OK 016: like on another college''s post blocked';
  end;
end $$;

-- a comment on the other college's post must be refused
do $$ begin
  begin
    insert into public.post_comments (post_id, author_id, body) values ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'cross-college');
    raise exception 'FAIL: student A commented on a post of another college';
  exception when insufficient_privilege then raise notice 'OK 016: comment on another college''s post blocked';
  end;
end $$;

-- a comment on the own college's post still works
do $$ begin
  insert into public.post_comments (post_id, author_id, body) values ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'own college comment');
  raise notice 'OK 016: a comment on the own college''s post still works';
end $$;

-- a like on the own college's post still works
do $$ begin
  insert into public.post_likes (post_id, user_id) values ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001');
  raise exception 'FAIL: duplicate like should raise unique_violation';
exception when unique_violation then
  raise notice 'OK 016: like on the own college''s post still accepted (duplicate row)';
end $$;

-- ---------------------------------------------------------------- super admin sees everything
select set_config('request.jwt.claim.sub', 'c0000000-0000-0000-0000-000000000003', false);
do $$
declare n int;
begin
  select count(*) into n from public.post_likes;
  if n <> 2 then raise exception 'FAIL: super admin sees % likes (expected 2)', n; end if;
  raise notice 'OK 016: super admin still sees every like';

  select count(*) into n from public.platform_settings;
  if n < 1 then raise exception 'FAIL: super admin cannot read platform_settings'; end if;
  raise notice 'OK 016: super admin can read platform_settings';
end $$;
reset role;

-- cleanup
delete from public.post_comments where post_id in ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002');
delete from public.post_likes where post_id in ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002');
delete from public.posts where id in ('d0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002');
delete from public.platform_settings where key = 'landing_testimonial';
delete from public.verification_requests where user_id in ('c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002');
delete from public.students where user_id in ('c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002');
delete from public.user_roles where user_id in ('c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003');
delete from public.users where id in ('c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003');
delete from auth.users where id in ('c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003');

select 'DONE 016_rls_tightening' as result;
