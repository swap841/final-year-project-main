/**
 * FILE: supabase/migrations/002_functions.sql
 * PURPOSE: SECURITY DEFINER helper functions used by every RLS policy, plus RPCs.
 */
create or replace function public.has_role(r public.user_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = r and is_active);
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role('SUPER_ADMIN');
$$;

create or replace function public.my_college_ids() returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct cid), '{}') from (
    select college_id as cid from user_roles where user_id = auth.uid() and is_active and college_id is not null
    union
    select i.id from institutions i join user_roles ur on ur.institution_id = i.parent_institution_id
      where ur.user_id = auth.uid() and ur.is_active and ur.role = 'UNIV_ADMIN'
  ) s;
$$;

create or replace function public.my_institution_ids() returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x), '{}') from (
    select institution_id as x from user_roles where user_id = auth.uid() and is_active and institution_id is not null
    union
    select college_id from user_roles where user_id = auth.uid() and is_active and college_id is not null
  ) s;
$$;

create or replace function public.has_role_in_college(r public.user_role, cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = r and college_id = cid and is_active);
$$;

create or replace function public.is_univ_admin_of_college(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from institutions i join user_roles ur on ur.institution_id = i.parent_institution_id
    where i.id = cid and ur.user_id = auth.uid() and ur.role = 'UNIV_ADMIN' and ur.is_active
  );
$$;

create or replace function public.is_univ_admin_of(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'UNIV_ADMIN' and institution_id = uid and is_active);
$$;

create or replace function public.is_staff_of_college(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_admin()
    or public.is_univ_admin_of_college(cid)
    or exists (select 1 from user_roles where user_id = auth.uid() and college_id = cid and is_active
               and role in ('COLLEGE_ADMIN','FACULTY','TPO'));
$$;

create or replace function public.is_verified() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and is_active
                 and role in ('SUPER_ADMIN','UNIV_ADMIN','COLLEGE_ADMIN','FACULTY','TPO'))
      or exists (select 1 from verification_requests where user_id = auth.uid() and status = 'APPROVED');
$$;

create or replace function public.is_conv_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_members where conversation_id = cid and user_id = auth.uid());
$$;

create or replace function public.shares_college(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles where user_id = other and is_active and college_id = any (public.my_college_ids())
  ) or exists (
    select 1 from user_roles ur join institutions i on i.id = ur.college_id
    where ur.user_id = other and ur.is_active and i.parent_institution_id = any (public.my_institution_ids())
  );
$$;

create or replace function public.is_connected(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from connections where status = 'ACCEPTED'
    and ((sender_id = auth.uid() and receiver_id = other) or (receiver_id = auth.uid() and sender_id = other)));
$$;

create or replace function public.public_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'verified_users', (select count(distinct user_id) from verification_requests where status = 'APPROVED'),
    'universities', (select count(*) from institutions where type = 'UNIVERSITY' and status = 'ACTIVE'),
    'colleges', (select count(*) from institutions where type = 'COLLEGE' and status = 'ACTIVE'),
    'open_jobs', (select count(*) from jobs where status = 'APPROVED'),
    'upcoming_events', (select count(*) from events where status = 'APPROVED' and starts_at >= now()),
    'connections', (select count(*) from connections where status = 'ACCEPTED')
  );
$$;

create or replace function public.directory_search(q text default null, college uuid default null, lim int default 20, off int default 0)
returns table (id uuid, name text, headline text, photo_url text, role public.user_role, college_id uuid, college_name text, batch_year int, company text, department text)
language sql stable security definer set search_path = public as $$
  select distinct on (u.id) u.id, u.name, u.headline, u.photo_url, ur.role, ur.college_id, i.name,
    case when ur.role = 'ALUMNI' then a.batch_year else null end as batch_year,
    case when auth.uid() is not null and coalesce((select visibility from privacy_settings ps where ps.user_id = u.id and ps.field = 'company'), 'VERIFIED_USERS') <> 'ONLY_ME'
      then a.company else null end as company,
    case when ur.role in ('FACULTY','TPO') then d.name else null end as department
  from users u
  join user_roles ur on ur.user_id = u.id and ur.is_active and ur.role in ('STUDENT','ALUMNI','FACULTY','COLLEGE_ADMIN','TPO')
  join institutions i on i.id = ur.college_id
  left join alumni a on a.user_id = u.id
  left join departments d on d.id = ur.department_id
  where (ur.role in ('STUDENT','ALUMNI') and exists (select 1 from verification_requests v where v.user_id = u.id and v.status = 'APPROVED'))
     or ur.role in ('FACULTY','COLLEGE_ADMIN','TPO')
    and (college is null or ur.college_id = college)
    and (q is null or q = '' or u.name ilike '%' || q || '%' or u.headline ilike '%' || q || '%' or a.company ilike '%' || q || '%' or d.name ilike '%' || q || '%')
  order by u.id
  limit least(greatest(lim, 1), 50) offset greatest(off, 0);
$$;

create or replace function public.start_conversation(other_user uuid) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.is_connected(other_user) then raise exception 'You can only message accepted connections'; end if;
  select m1.conversation_id into cid from conversation_members m1
    join conversation_members m2 on m2.conversation_id = m1.conversation_id
    where m1.user_id = auth.uid() and m2.user_id = other_user limit 1;
  if cid is not null then return cid; end if;
  insert into conversations default values returning id into cid;
  insert into conversation_members(conversation_id, user_id) values (cid, auth.uid()), (cid, other_user);
  return cid;
end $$;

create or replace function public.my_conversations() returns table (
  conversation_id uuid, last_message_at timestamptz, other_id uuid, other_name text, other_photo text, last_body text, unread bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.last_message_at, u.id, u.name, u.photo_url,
    (select body from messages m where m.conversation_id = c.id order by created_at desc limit 1),
    (select count(*) from messages m where m.conversation_id = c.id and m.sender_id <> auth.uid()
       and m.created_at > coalesce(me.last_read_at, 'epoch'::timestamptz))
  from conversation_members me
  join conversations c on c.id = me.conversation_id
  join conversation_members other on other.conversation_id = c.id and other.user_id <> me.user_id
  join users u on u.id = other.user_id
  where me.user_id = auth.uid()
  order by c.last_message_at desc nulls last;
$$;

create or replace function public.donation_summary(cid uuid default null) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'paid_paise', coalesce(sum(amount_paise) filter (where status = 'PAID'), 0),
    'paid_count', count(*) filter (where status = 'PAID'),
    'pending_count', count(*) filter (where status = 'PENDING'),
    'donors', count(distinct donor_id) filter (where status = 'PAID'))
  from donations where cid is null or college_id = cid;
$$;
revoke execute on function public.donation_summary(uuid) from public, anon, authenticated;

create or replace function public.event_registration_count(eid uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from event_registrations r join events e on e.id = r.event_id
  where r.event_id = eid and (e.status in ('APPROVED','COMPLETED') or e.created_by = auth.uid() or public.is_staff_of_college(e.college_id));
$$;
grant execute on function public.event_registration_count(uuid) to anon, authenticated;

create or replace function public.visible_fields(target uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(f), '{}') from (
    select f, coalesce((select visibility from privacy_settings where user_id = target and field = f),
                       case when f = 'phone' then 'CONNECTIONS' else 'VERIFIED_USERS' end) as vis
    from unnest(array['email','phone','company']) as f
  ) s
  where target = auth.uid()
     or vis = 'PUBLIC'
     or (vis = 'VERIFIED_USERS' and public.is_verified())
     or (vis = 'CONNECTIONS' and public.is_connected(target));
$$;
revoke execute on function public.visible_fields(uuid) from anon;

revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;
grant execute on function public.directory_search(text, uuid, int, int) to anon, authenticated;
revoke execute on function public.start_conversation(uuid) from anon;
revoke execute on function public.my_conversations() from anon;