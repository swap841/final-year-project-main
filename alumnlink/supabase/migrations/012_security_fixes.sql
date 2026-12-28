/**
 * FILE: supabase/migrations/012_security_fixes.sql
 * PURPOSE: Wave 0 security fixes — close the anonymous directory leak (AL-01), fix the directory_search
 *          WHERE precedence bug (AL-02), pin students/alumni college columns on self-update (AL-09),
 *          make audit_logs append-only (AL-14).
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 011, in order
 * CALLS: 002/008 helpers (is_verified, my_college_ids, is_staff_of_college)
 * EXPORTS: directory_search(text, uuid, int, int) replacement, pin_member_college trigger, audit_logs_append_only trigger
 * CONTROL FLOW: applied once, after 011_security_fixes; SQL test in supabase/tests/012_security_fixes.sql
 * SIZE: medium
 */

-- ---------------------------------------------------------------------------
-- AL-01: the member directory is for signed-in verified members only.
-- Anon loses the grant; the function also refuses a caller who is not verified.
-- ---------------------------------------------------------------------------
revoke execute on function public.directory_search(text, uuid, int, int) from public, anon;
grant execute on function public.directory_search(text, uuid, int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- AL-01 + AL-02: rewrite directory_search so the college and search filters apply
-- to BOTH branches (students/alumni and staff). The old WHERE was
--   (student AND verified) OR (staff) AND college AND q
-- so the filters bound only to the staff branch.
-- ---------------------------------------------------------------------------
create or replace function public.directory_search(q text default null, college uuid default null, lim int default 20, off int default 0)
returns table (id uuid, name text, headline text, photo_url text, role public.user_role, college_id uuid, college_name text, batch_year int, company text, department text)
language sql stable security definer set search_path = public as $$
  select distinct on (u.id) u.id, u.name, u.headline, u.photo_url, ur.role, ur.college_id, i.name,
    case when ur.role = 'ALUMNI' then a.batch_year else null end as batch_year,
    case when coalesce((select visibility from privacy_settings ps where ps.user_id = u.id and ps.field = 'company'), 'VERIFIED_USERS') <> 'ONLY_ME'
      then a.company else null end as company,
    case when ur.role in ('FACULTY','TPO') then d.name else null end as department
  from users u
  join user_roles ur on ur.user_id = u.id and ur.is_active and ur.role in ('STUDENT','ALUMNI','FACULTY','COLLEGE_ADMIN','TPO')
  join institutions i on i.id = ur.college_id
  left join alumni a on a.user_id = u.id
  left join departments d on d.id = ur.department_id
  where public.is_verified()
    and (
      (ur.role in ('STUDENT','ALUMNI') and exists (select 1 from verification_requests v where v.user_id = u.id and v.status = 'APPROVED'))
      or ur.role in ('FACULTY','COLLEGE_ADMIN','TPO')
    )
    and (college is null or ur.college_id = college)
    and (q is null or q = ''
         or u.name ilike '%' || q || '%'
         or u.headline ilike '%' || q || '%'
         or a.company ilike '%' || q || '%'
         or d.name ilike '%' || q || '%')
  order by u.id
  limit least(greatest(lim, 1), 50) offset greatest(off, 0);
$$;

-- ---------------------------------------------------------------------------
-- AL-09: a member can edit their own students/alumni row, but not move it to
-- another college or department. Staff edits go through the service-role client
-- (auth.uid() is null there), so they still work.
-- ---------------------------------------------------------------------------
create or replace function public.pin_member_college() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null then
    if new.college_id is distinct from old.college_id then
      raise exception 'college_id cannot be changed by the member' using errcode = '42501';
    end if;
    if new.department_id is distinct from old.department_id then
      raise exception 'department_id cannot be changed by the member' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists pin_member_college_students on public.students;
create trigger pin_member_college_students before update on public.students
  for each row execute function public.pin_member_college();

drop trigger if exists pin_member_college_alumni on public.alumni;
create trigger pin_member_college_alumni before update on public.alumni
  for each row execute function public.pin_member_college();

-- ---------------------------------------------------------------------------
-- AL-14: audit_logs is append-only. No UPDATE or DELETE. The only update that
-- is allowed is the FK cascade that nulls actor_id when a user is deleted.
-- ---------------------------------------------------------------------------
create or replace function public.audit_logs_append_only() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE'
     and new.actor_id is null
     and old.actor_id is not null
     and (to_jsonb(new) - 'actor_id') = (to_jsonb(old) - 'actor_id') then
    return new;
  end if;
  raise exception 'audit_logs is append-only (no % allowed)', tg_op using errcode = '42501';
end $$;

drop trigger if exists audit_logs_append_only on public.audit_logs;
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function public.audit_logs_append_only();

revoke update, delete on public.audit_logs from authenticated, anon;
