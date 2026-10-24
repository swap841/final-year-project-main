-- Local-only photo posts + mentor matching smoke test (run after .local-feed-test.sql). Not part of the app.
\set ON_ERROR_STOP on
reset role;
insert into departments (college_id, name) select id, 'Computer Science' from institutions where name = 'Demo College of Engineering' on conflict do nothing;
insert into students (user_id, college_id, department_id)
  select '22222222-2222-2222-2222-222222222222', i.id, d.id from institutions i join departments d on d.college_id = i.id and d.name = 'Computer Science'
  where i.name = 'Demo College of Engineering' on conflict (user_id) do update set department_id = excluded.department_id;
insert into auth.users (id, email, raw_user_meta_data) values ('66666666-6666-6666-6666-666666666666', 'alum2@example.com', '{"full_name":"Alum E"}');
insert into user_roles (user_id, role, college_id) select '66666666-6666-6666-6666-666666666666', 'ALUMNI', id from institutions where name = 'Demo College of Engineering';
insert into alumni (user_id, college_id, department_id)
  select '66666666-6666-6666-6666-666666666666', d.college_id, d.id from departments d where d.name = 'Computer Science';
insert into mentorship_profiles (alumni_id, available, areas) values ('66666666-6666-6666-6666-666666666666', true, array['Data Science', 'Cooking']);
update mentorship_profiles set max_mentees = 5, areas = array['Finance'] where alumni_id = '55555555-5555-5555-5555-555555555555';

set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
update students set goals = array['data science'] where user_id = auth.uid();
select 'ranked' as check, alumni_id, score, matched, same_department from public.mentor_matches(); -- 6666 first (2 + 1)
insert into posts (author_id, college_id, body, image_path) select auth.uid(), id, '', auth.uid()::text || '/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg' from institutions where name = 'Demo College of Engineering';
do $$ begin
  begin insert into posts (author_id, college_id, body, image_path) select auth.uid(), id, 'x', '55555555-5555-5555-5555-555555555555/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg' from institutions where name = 'Demo College of Engineering';
    raise exception 'FAIL: foreign image path';
  exception when check_violation then raise notice 'OK: image in another user folder blocked'; end;
end $$;
select 'photo posts' as check, count(*) from posts where image_path is not null;  -- 1
