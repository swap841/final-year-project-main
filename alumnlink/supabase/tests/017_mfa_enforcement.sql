-- SQL test for supabase/migrations/017_mfa_enforcement.sql (AUD-03, RLS layer).
-- Run on vanilla Postgres after: .local-stub.sql, migrations 001-017, seed.sql.
--   psql -f supabase/.local-stub.sql -f migrations/... -f seed.sql -f supabase/tests/017_mfa_enforcement.sql
-- Any FAIL line is a failing test; the file stops on the first SQL error.
\set ON_ERROR_STOP on

insert into auth.users (id, email, raw_user_meta_data) values
  ('e0000000-0000-0000-0000-000000000001', 'mfa-root@example.com', '{"full_name":"MFA Root"}'),
  ('e0000000-0000-0000-0000-000000000002', 'mfa-cadmin@example.com', '{"full_name":"MFA College Admin"}'),
  ('e0000000-0000-0000-0000-000000000003', 'mfa-fac@example.com', '{"full_name":"MFA Faculty"}');

insert into user_roles (user_id, role) values ('e0000000-0000-0000-0000-000000000001', 'SUPER_ADMIN');
insert into user_roles (user_id, role, college_id)
select 'e0000000-0000-0000-0000-000000000002', 'COLLEGE_ADMIN', id from institutions where name = 'Demo College of Engineering';
insert into user_roles (user_id, role, college_id)
select 'e0000000-0000-0000-0000-000000000003', 'FACULTY', id from institutions where name = 'Demo College of Engineering';

set role authenticated;

-- ---------------------------------------------------------------- flag OFF (default): no change
select set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000001', false);
select set_config('request.jwt.claims', '{"aal":"aal1"}', false);
do $$ begin
  if not public.mfa_required() then raise notice 'OK 017: mfa_required() is false by default'; end if;
  if not public.is_super_admin() then raise exception 'FAIL: flag off must not gate is_super_admin'; end if;
  raise notice 'OK 017: flag off — super admin with aal1 is still super admin';
end $$;

-- ---------------------------------------------------------------- flag ON
reset role;
insert into public.platform_settings (key, value) values ('mfa_enforcement', 'true'::jsonb)
on conflict (key) do update set value = 'true'::jsonb;
set role authenticated;

select set_config('request.jwt.claims', '{"aal":"aal1"}', false);
do $$ begin
  if not public.mfa_required() then raise exception 'FAIL: mfa_required() should be true'; end if;
  if public.is_super_admin() then raise exception 'FAIL: super admin with aal1 passed is_super_admin while MFA is required'; end if;
  raise notice 'OK 017: flag on — super admin with aal1 is NOT super admin';
end $$;

select set_config('request.jwt.claims', '{"aal":"aal2"}', false);
do $$ begin
  if not public.is_super_admin() then raise exception 'FAIL: super admin with aal2 must pass is_super_admin'; end if;
  raise notice 'OK 017: flag on — super admin with aal2 is super admin';
end $$;

-- college admin: gated
select set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000002', false);
select set_config('request.jwt.claims', '{"aal":"aal1"}', false);
do $$
declare c1 uuid;
begin
  select id into c1 from institutions where name = 'Demo College of Engineering';
  if public.has_role_in_college('COLLEGE_ADMIN', c1) then
    raise exception 'FAIL: college admin with aal1 passed has_role_in_college while MFA is required';
  end if;
  raise notice 'OK 017: flag on — college admin with aal1 is gated';
end $$;

select set_config('request.jwt.claims', '{"aal":"aal2"}', false);
do $$
declare c1 uuid;
begin
  select id into c1 from institutions where name = 'Demo College of Engineering';
  if not public.has_role_in_college('COLLEGE_ADMIN', c1) then
    raise exception 'FAIL: college admin with aal2 must pass has_role_in_college';
  end if;
  raise notice 'OK 017: flag on — college admin with aal2 passes';
end $$;

-- faculty is NOT an admin role: never gated
select set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000003', false);
select set_config('request.jwt.claims', '{"aal":"aal1"}', false);
do $$
declare c1 uuid;
begin
  select id into c1 from institutions where name = 'Demo College of Engineering';
  if not public.has_role_in_college('FACULTY', c1) then
    raise exception 'FAIL: a FACULTY session with aal1 must not be gated by MFA';
  end if;
  raise notice 'OK 017: faculty is not gated by MFA';
end $$;

reset role;

-- ---------------------------------------------------------------- flag OFF again: back to normal
update public.platform_settings set value = 'false'::jsonb where key = 'mfa_enforcement';
set role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-0000-0000-000000000001', false);
select set_config('request.jwt.claims', '{"aal":"aal1"}', false);
do $$ begin
  if not public.is_super_admin() then raise exception 'FAIL: flag off must restore the 002 behaviour'; end if;
  raise notice 'OK 017: flag off — super admin with aal1 works again';
end $$;
reset role;

-- cleanup
delete from public.platform_settings where key = 'mfa_enforcement';
delete from public.user_roles where user_id in ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003');
delete from public.users where id in ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003');
delete from auth.users where id in ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003');

select 'DONE 017_mfa_enforcement' as result;
