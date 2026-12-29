-- SQL test for supabase/migrations/012_security_fixes.sql (AL-01, AL-02, AL-09, AL-14).
-- Run on vanilla Postgres after: .local-stub.sql, migrations 001-012, seed.sql.
--   psql -f supabase/.local-stub.sql -f migrations/... -f seed.sql -f supabase/tests/012_security_fixes.sql
-- Any FAIL line is a failing test; the file stops on the first SQL error.
\set ON_ERROR_STOP on

-- Two verified students, one per seed college.
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000001', 'stud-a@example.com', '{"full_name":"Student A"}'),
  ('a0000000-0000-0000-0000-000000000002', 'stud-b@example.com', '{"full_name":"Student B"}'),
  ('a0000000-0000-0000-0000-000000000003', 'pending-c@example.com', '{"full_name":"Pending C"}');

insert into user_roles (user_id, role, college_id)
select 'a0000000-0000-0000-0000-000000000001', 'STUDENT', id from institutions where name = 'Demo College of Engineering';
insert into user_roles (user_id, role, college_id)
select 'a0000000-0000-0000-0000-000000000002', 'STUDENT', id from institutions where name = 'Demo Institute of Management';
insert into user_roles (user_id, role, college_id)
select 'a0000000-0000-0000-0000-000000000003', 'STUDENT', id from institutions where name = 'Demo College of Engineering';

insert into students (user_id, college_id)
select 'a0000000-0000-0000-0000-000000000001', id from institutions where name = 'Demo College of Engineering';
insert into students (user_id, college_id)
select 'a0000000-0000-0000-0000-000000000002', id from institutions where name = 'Demo Institute of Management';
insert into students (user_id, college_id)
select 'a0000000-0000-0000-0000-000000000003', id from institutions where name = 'Demo College of Engineering';

insert into verification_requests (user_id, college_id, status)
select 'a0000000-0000-0000-0000-000000000001', id, 'APPROVED' from institutions where name = 'Demo College of Engineering';
insert into verification_requests (user_id, college_id, status)
select 'a0000000-0000-0000-0000-000000000002', id, 'APPROVED' from institutions where name = 'Demo Institute of Management';

-- AL-01: anon must not be able to call directory_search at all.
set role anon;
do $$ begin
  begin
    perform * from public.directory_search(null, null, 20, 0);
    raise exception 'FAIL: anon called directory_search';
  exception when insufficient_privilege then raise notice 'OK AL-01: anon directory_search blocked';
  end;
end $$;
reset role;

-- AL-01: an authenticated but UNVERIFIED user gets no rows.
set role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000003', false);
do $$ begin
  if (select count(*) from public.directory_search(null, null, 20, 0)) <> 0 then
    raise exception 'FAIL: unverified user saw the directory';
  end if;
  raise notice 'OK AL-01: unverified user gets 0 rows';
end $$;

-- AL-02: the college filter must apply to students/alumni too, not only to staff.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000001', false);
do $$
declare c1 uuid; c2 uuid; n1 int; n2 int;
begin
  select id into c1 from institutions where name = 'Demo College of Engineering';
  select id into c2 from institutions where name = 'Demo Institute of Management';
  select count(*) into n1 from public.directory_search(null, c1, 50, 0);
  select count(*) into n2 from public.directory_search(null, c2, 50, 0);
  if n1 = 0 then raise exception 'FAIL: college 1 returned no students'; end if;
  if n2 = 0 then raise exception 'FAIL: college 2 returned no students (filter too strict)'; end if;
  -- the directory is global for verified members; the college filter must only narrow it to that college
  if exists (select 1 from public.directory_search(null, c1, 50, 0) d where d.college_id <> c1) then
    raise exception 'FAIL: college 1 filter leaked a row from another college';
  end if;
  if exists (select 1 from public.directory_search(null, c2, 50, 0) d where d.college_id <> c2) then
    raise exception 'FAIL: college 2 filter leaked a row from another college';
  end if;
  raise notice 'OK AL-02: college filter applied to students (college1=%, college2=%)', n1, n2;
end $$;
reset role;

-- AL-09: a member cannot move their own students row to another college.
set role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000001', false);
do $$
declare c2 uuid;
begin
  select id into c2 from institutions where name = 'Demo Institute of Management';
  begin
    update public.students set college_id = c2 where user_id = auth.uid();
    raise exception 'FAIL: member changed their own college_id';
  exception when insufficient_privilege then raise notice 'OK AL-09: college_id change blocked';
  end;
end $$;
-- a normal self-update (goals) still works
update public.students set goals = array['internship'] where user_id = auth.uid();
reset role;

-- AL-14: audit_logs is append-only.
insert into public.audit_logs (actor_id, action, entity, entity_id)
values ('a0000000-0000-0000-0000-000000000001', 'test.append', 'users', 'a0000000-0000-0000-0000-000000000001');

set role authenticated;
do $$ begin
  begin
    delete from public.audit_logs where action = 'test.append';
    raise exception 'FAIL: authenticated deleted an audit row';
  exception when insufficient_privilege then raise notice 'OK AL-14: audit_logs delete blocked';
  end;
end $$;
reset role;

do $$ begin
  begin
    update public.audit_logs set action = 'test.changed' where action = 'test.append';
    raise exception 'FAIL: audit row was updated';
  exception when insufficient_privilege then raise notice 'OK AL-14: audit_logs update blocked';
  end;
end $$;

-- cleanup
-- the append-only trigger blocks DELETE even for the table owner, so disable it for this test row only
alter table public.audit_logs disable trigger audit_logs_append_only;
delete from public.audit_logs where action = 'test.append';
alter table public.audit_logs enable trigger audit_logs_append_only;
delete from public.verification_requests where user_id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002');
delete from public.students where user_id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003');
delete from public.user_roles where user_id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003');
delete from public.users where id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003');
delete from auth.users where id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003');

select 'DONE 012_security_fixes' as result;
