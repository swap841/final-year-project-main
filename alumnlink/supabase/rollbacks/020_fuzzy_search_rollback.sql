/**
 * FILE: supabase/rollbacks/020_fuzzy_search_rollback.sql
 * PURPOSE: Rollback for 020_fuzzy_search.sql — restores the 012 directory_search (ILIKE only) and drops the
 *          new functions (search_jobs, search_events, search_suggest, fuzzy_sim).
 * TYPE: migration-rollback
 * CALLED BY: owner, manually in the SQL editor — ONLY if 020 has to be undone
 * CALLS: none
 * EXPORTS: directory_search (012 version)
 * CONTROL FLOW: run once; the pages then fall back to the old PostgREST queries (they call the new RPCs,
 *               so only roll back together with the app code)
 * SIZE: small
 */
drop function if exists public.search_jobs(text, int, int);
drop function if exists public.search_events(text, int, int);
drop function if exists public.search_suggest(text, int);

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

drop function if exists public.fuzzy_sim(text, text);
