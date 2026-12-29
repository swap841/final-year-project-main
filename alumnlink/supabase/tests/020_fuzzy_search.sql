-- SQL test for supabase/migrations/020_fuzzy_search.sql (fuzzy search + autocomplete).
-- Run on vanilla Postgres after: .local-stub.sql, migrations 001-020, seed.sql.
--   psql -f supabase/.local-stub.sql -f migrations/... -f seed.sql -f supabase/tests/020_fuzzy_search.sql
-- Any FAIL line is a failing test; the file stops on the first SQL error.
\set ON_ERROR_STOP on

-- 1. the similarity function
do $$ begin
  if public.fuzzy_sim('devloper', 'Developer') < 0.6 then raise exception 'FAIL: fuzzy_sim(devloper, Developer) = %', public.fuzzy_sim('devloper', 'Developer'); end if;
  raise notice 'OK 020: fuzzy_sim(devloper, Developer) = %', round(public.fuzzy_sim('devloper', 'Developer')::numeric, 2);
  if public.fuzzy_sim('asaha', 'Asha') < 0.4 then raise exception 'FAIL: fuzzy_sim(asaha, Asha) = %', public.fuzzy_sim('asaha', 'Asha'); end if;
  raise notice 'OK 020: fuzzy_sim(asaha, Asha) = %', round(public.fuzzy_sim('asaha', 'Asha')::numeric, 2);
  if public.fuzzy_sim('zzzz', 'Developer') >= 0.2 then raise exception 'FAIL: unrelated strings score high'; end if;
  raise notice 'OK 020: unrelated strings score low';
end $$;

-- 2. data: a verified student (Asha Rao) and one APPROVED job with a misspelled title
insert into auth.users (id, email, raw_user_meta_data) values
  ('a2000000-0000-4000-8000-000000000001', 'fuzzy-asha@example.com', '{"full_name":"Asha Rao"}'),
  ('a2000000-0000-4000-8000-000000000002', 'fuzzy-poster@example.com', '{"full_name":"Poster One"}');

insert into user_roles (user_id, role, college_id)
select 'a2000000-0000-4000-8000-000000000001', 'STUDENT', id from institutions where name = 'Demo College of Engineering';
insert into user_roles (user_id, role, college_id)
select 'a2000000-0000-4000-8000-000000000002', 'ALUMNI', id from institutions where name = 'Demo College of Engineering';
insert into students (user_id, college_id)
select 'a2000000-0000-4000-8000-000000000001', id from institutions where name = 'Demo College of Engineering';
insert into alumni (user_id, college_id)
select 'a2000000-0000-4000-8000-000000000002', id from institutions where name = 'Demo College of Engineering';
insert into verification_requests (user_id, college_id, status)
select 'a2000000-0000-4000-8000-000000000001', id, 'APPROVED' from institutions where name = 'Demo College of Engineering';

insert into jobs (posted_by, college_id, title, company, location, description, status)
select 'a2000000-0000-4000-8000-000000000002', id, 'Devloper', 'Qspider', 'Pune',
       'A job description that is long enough for the check constraint.', 'APPROVED'
from institutions where name = 'Demo College of Engineering';

-- 3. jobs search: wrong spelling, half spelling, and a miss
set role anon;
do $$
declare n int; t text;
begin
  select count(*) into n from public.search_jobs('developer', 20, 0);
  if n < 1 then raise exception 'FAIL: search_jobs(developer) found nothing (typo of Devloper)'; end if;
  raise notice 'OK 020: search_jobs(developer) finds the misspelled Devloper row';

  select count(*) into n from public.search_jobs('dev', 20, 0);
  if n < 1 then raise exception 'FAIL: search_jobs(dev) found nothing (half spelling)'; end if;
  raise notice 'OK 020: search_jobs(dev) finds it (prefix)';

  select count(*) into n from public.search_jobs('qqqqq', 20, 0);
  if n <> 0 then raise exception 'FAIL: search_jobs(qqqqq) returned % rows', n; end if;
  raise notice 'OK 020: an unrelated word returns nothing';

  select title into t from public.search_jobs('dev', 20, 0) limit 1;
  if t <> 'Devloper' then raise exception 'FAIL: best match for dev is %', t; end if;
  raise notice 'OK 020: best match first';
end $$;

-- 4. autocomplete for an anonymous visitor: jobs yes, people no
do $$
declare n int; v text;
begin
  select count(*) into n from public.search_suggest('dev', 8) where kind = 'job' and value = 'Devloper';
  if n <> 1 then raise exception 'FAIL: search_suggest(dev) did not suggest the job'; end if;
  raise notice 'OK 020: search_suggest(dev) suggests the job title';

  select count(*) into n from public.search_suggest('asah', 8) where kind = 'person';
  if n <> 0 then raise exception 'FAIL: anon got % person suggestions', n; end if;
  raise notice 'OK 020: anon gets no person suggestions';
end $$;

-- 5. as a verified member: the directory is fuzzy and people are suggested
select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', false);
set role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.directory_search('asaha', null, 20, 0);
  if n < 1 then raise exception 'FAIL: directory_search(asaha) did not find Asha Rao'; end if;
  raise notice 'OK 020: directory_search(asaha) finds Asha Rao (typo)';

  select count(*) into n from public.search_suggest('asah', 8) where kind = 'person' and value = 'Asha Rao';
  if n <> 1 then raise exception 'FAIL: a verified member got no person suggestion'; end if;
  raise notice 'OK 020: a verified member gets the person suggestion';
end $$;
reset role;

-- cleanup
delete from public.jobs where title = 'Devloper' and company = 'Qspider';
delete from public.verification_requests where user_id = 'a2000000-0000-4000-8000-000000000001';
delete from public.students where user_id = 'a2000000-0000-4000-8000-000000000001';
delete from public.alumni where user_id = 'a2000000-0000-4000-8000-000000000002';
delete from public.user_roles where user_id in ('a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002');
delete from public.users where id in ('a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002');
delete from auth.users where id in ('a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002');

select 'DONE 020_fuzzy_search' as result;
