-- SQL test for supabase/migrations/013_performance_indexes.sql.
-- Run after: .local-stub.sql, migrations 001-013, seed.sql.
\set ON_ERROR_STOP on

do $$
declare
  want text[] := array[
    'notifications_user_created','post_likes_user','posts_author_created','jobs_posted_by',
    'events_created_by','event_registrations_event','mentorship_requests_student',
    'verification_requests_user_created'];
  missing text[];
begin
  select array_agg(i) into missing
  from unnest(want) as i
  where not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = i);
  if missing is not null then
    raise exception 'FAIL: missing indexes: %', missing;
  end if;
  raise notice 'OK: all 8 indexes from 013 exist';
end $$;

select 'DONE 013_performance_indexes' as result;
