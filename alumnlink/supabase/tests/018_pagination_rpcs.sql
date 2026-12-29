-- SQL test for supabase/migrations/018_pagination_rpcs.sql (Phase 3: paginated inbox + admin user list).
-- Run on vanilla Postgres after: .local-stub.sql, migrations 001-018, seed.sql.
--   psql -f supabase/.local-stub.sql -f migrations/... -f seed.sql -f supabase/tests/018_pagination_rpcs.sql
-- Any FAIL line is a failing test; the file stops on the first SQL error.
\set ON_ERROR_STOP on

insert into auth.users (id, email, raw_user_meta_data) values
  ('f0000000-0000-0000-0000-000000000001', 'pg-a@example.com', '{"full_name":"Pg A"}'),
  ('f0000000-0000-0000-0000-000000000002', 'pg-b@example.com', '{"full_name":"Pg B"}'),
  ('f0000000-0000-0000-0000-000000000003', 'pg-c@example.com', '{"full_name":"Pg C"}'),
  ('f0000000-0000-0000-0000-000000000004', 'pg-d@example.com', '{"full_name":"Pg D"}');

insert into user_roles (user_id, role, college_id)
select v.uid::uuid, 'STUDENT', i.id
from (values ('f0000000-0000-0000-0000-000000000001'), ('f0000000-0000-0000-0000-000000000002'),
             ('f0000000-0000-0000-0000-000000000003'), ('f0000000-0000-0000-0000-000000000004')) as v(uid)
cross join institutions i where i.name = 'Demo College of Engineering';

insert into students (user_id, college_id)
select v.uid::uuid, i.id
from (values ('f0000000-0000-0000-0000-000000000001'), ('f0000000-0000-0000-0000-000000000002'),
             ('f0000000-0000-0000-0000-000000000003'), ('f0000000-0000-0000-0000-000000000004')) as v(uid)
cross join institutions i where i.name = 'Demo College of Engineering';

insert into verification_requests (user_id, college_id, status)
select v.uid::uuid, i.id, 'APPROVED'
from (values ('f0000000-0000-0000-0000-000000000001'), ('f0000000-0000-0000-0000-000000000002'),
             ('f0000000-0000-0000-0000-000000000003'), ('f0000000-0000-0000-0000-000000000004')) as v(uid)
cross join institutions i where i.name = 'Demo College of Engineering';

-- three conversations for A (with B, C, D) — different last_message_at so the order is known
insert into conversations (id, last_message_at) values
  ('a1000000-0000-0000-0000-000000000001', now()),
  ('a1000000-0000-0000-0000-000000000002', now() - interval '1 hour'),
  ('a1000000-0000-0000-0000-000000000003', now() - interval '2 hours');

insert into conversation_members (conversation_id, user_id) values
  ('a1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001'),
  ('a1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002'),
  ('a1000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001'),
  ('a1000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003'),
  ('a1000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000001'),
  ('a1000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004');

insert into messages (conversation_id, sender_id, body) values
  ('a1000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'hi from B'),
  ('a1000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'hello from C'),
  ('a1000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004', 'yo from D');

-- ---------------------------------------------------------------- inbox paging (as student A)
set role authenticated;
select set_config('request.jwt.claim.sub', 'f0000000-0000-0000-0000-000000000001', false);

do $$
declare n int; first_id uuid; last_id uuid;
begin
  select count(*) into n from public.my_conversations(2, 0);
  if n <> 2 then raise exception 'FAIL: page 1 returned % rows (expected 2)', n; end if;
  raise notice 'OK 018: my_conversations(2,0) returned 2 rows';

  select count(*) into n from public.my_conversations(2, 2);
  if n <> 1 then raise exception 'FAIL: page 2 returned % rows (expected 1)', n; end if;
  raise notice 'OK 018: my_conversations(2,2) returned 1 row';

  select public.my_conversations_count() into n;
  if n <> 3 then raise exception 'FAIL: my_conversations_count() = % (expected 3)', n; end if;
  raise notice 'OK 018: my_conversations_count() = 3';

  select conversation_id into first_id from public.my_conversations(1, 0);
  select conversation_id into last_id from public.my_conversations(1, 2);
  if first_id <> 'a1000000-0000-0000-0000-000000000001' then raise exception 'FAIL: first row is not the newest conversation'; end if;
  if last_id <> 'a1000000-0000-0000-0000-000000000003' then raise exception 'FAIL: last row is not the oldest conversation'; end if;
  raise notice 'OK 018: order by last_message_at desc is kept across pages';

  -- the admin RPCs are service-role only
  begin
    perform * from public.admin_users_page(null, null, 20, 0);
    raise exception 'FAIL: authenticated called admin_users_page';
  exception when insufficient_privilege then raise notice 'OK 018: admin_users_page is service-role only';
  end;
end $$;
reset role;

-- ---------------------------------------------------------------- admin user paging (service role)
do $$
declare n int;
begin
  select count(*) into n from public.admin_users_page(array[(select id from institutions where name = 'Demo College of Engineering')], null, 100, 0);
  if n < 4 then raise exception 'FAIL: admin_users_page returned % users (expected at least 4)', n; end if;
  raise notice 'OK 018: admin_users_page returned % users for the college', n;

  select count(*) into n from public.admin_users_page(array[(select id from institutions where name = 'Demo College of Engineering')], array['FACULTY'], 100, 0);
  if n <> 0 then raise exception 'FAIL: role filter FACULTY returned % rows (expected 0)', n; end if;
  raise notice 'OK 018: role filter applied in SQL';

  select count(*) into n from public.admin_users_page(array[(select id from institutions where name = 'Demo College of Engineering')], null, 2, 0);
  if n <> 2 then raise exception 'FAIL: admin_users_page limit 2 returned % rows', n; end if;
  raise notice 'OK 018: admin_users_page honours the limit';

  if (select public.admin_users_count(array[(select id from institutions where name = 'Demo College of Engineering')], null)) < 4 then
    raise exception 'FAIL: admin_users_count is too small';
  end if;
  raise notice 'OK 018: admin_users_count matches';
end $$;

-- cleanup
delete from public.messages where conversation_id in ('a1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000003');
delete from public.conversation_members where conversation_id in ('a1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000003');
delete from public.conversations where id in ('a1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000003');
delete from public.verification_requests where user_id in ('f0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004');
delete from public.students where user_id in ('f0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004');
delete from public.user_roles where user_id in ('f0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004');
delete from public.users where id in ('f0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004');
delete from auth.users where id in ('f0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000004');

select 'DONE 018_pagination_rpcs' as result;
