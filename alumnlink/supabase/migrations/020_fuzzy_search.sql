/**
 * FILE: supabase/migrations/020_fuzzy_search.sql
 * PURPOSE: Phase 6 — typo-tolerant search + autocomplete suggestions, in the database.
 *          - public.fuzzy_sim(a, b): trigram similarity (Dice) in plain SQL — no extension needed, so it
 *            works on any Postgres (pg_trgm + a GIN index can replace it later, the callers stay the same).
 *          - directory_search(q, college, lim, off): now also matches typos (similarity >= 0.4) and
 *            returns the best matches first (exact prefix → substring → fuzzy → name).
 *          - search_jobs(q, lim, off) / search_events(q, lim, off): ranked, paginated, fuzzy search
 *            (replaces the ILIKE-only PostgREST filter on the public pages).
 *          - search_suggest(q, lim): autocomplete rows (kind, value, extra) from approved job titles /
 *            companies / locations, upcoming events, and — only for a verified member — people.
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 018, in order
 * CALLS: public.is_verified(), public.my_college_ids()
 * EXPORTS: fuzzy_sim(text,text), directory_search(text,uuid,int,int) (replaced), search_jobs, search_events, search_suggest
 * CONTROL FLOW: page ?q → rpc(search_jobs | search_events | directory_search) → ranked rows + total
 *               typing → rpc(search_suggest) → up to 8 suggestions → combobox
 *               rollback: supabase/rollbacks/020_fuzzy_search_rollback.sql; test: supabase/tests/020_fuzzy_search.sql
 * SIZE: medium
 */

-- ---------------------------------------------------------------------------
-- 1. Trigram similarity (Dice coefficient on the 3-char grams of the padded, lower-cased string).
--    fuzzy_sim('devloper', 'Developer') = 0.72 · fuzzy_sim('asaha', 'Asha') = 0.55
-- ---------------------------------------------------------------------------
create or replace function public.fuzzy_sim(a text, b text) returns real
language sql immutable parallel safe as $$
  with x as (select lower(coalesce(a, '')) as a, lower(coalesce(b, '')) as b),
  ga as (select distinct substr('  ' || x.a || ' ', i, 3) as g from x, generate_series(1, greatest(length(x.a), 1)) i),
  gb as (select distinct substr('  ' || x.b || ' ', i, 3) as g from x, generate_series(1, greatest(length(x.b), 1)) i),
  i as (select count(*) as c from ga join gb using (g)),
  t as (select (select count(*) from ga) + (select count(*) from gb) as n)
  select case when (select n from t) = 0 then 0::real
              else (2.0 * (select c from i)::real) / (select n from t)::real end;
$$;

-- Word-level score: the whole-string similarity OR the best single word ("asaha" vs "Asha Rao" -> "asha").
-- Used for every text field so a typo in one word of a name or a title still matches.
create or replace function public.fuzzy_score(q text, s text) returns real
language sql immutable parallel safe as $$
  select greatest(
    public.fuzzy_sim(q, s),
    coalesce((select max(public.fuzzy_sim(q, w))
              from unnest(regexp_split_to_array(lower(coalesce(s, '')), '\s+')) w
              where w <> ''), 0)
  )::real;
$$;

-- ---------------------------------------------------------------------------
-- 2. Directory search — same signature and rows as 012, now fuzzy + ranked.
-- ---------------------------------------------------------------------------
create or replace function public.directory_search(q text default null, college uuid default null, lim int default 20, off int default 0)
returns table (id uuid, name text, headline text, photo_url text, role public.user_role, college_id uuid, college_name text, batch_year int, company text, department text)
language sql stable security definer set search_path = public as $$
  with p as (select nullif(trim(coalesce(q, '')), '') as t),
  base as (
    select distinct on (u.id) u.id, u.name, u.headline, u.photo_url, ur.role, ur.college_id, i.name as college_name,
      case when ur.role = 'ALUMNI' then a.batch_year else null end as batch_year,
      case when coalesce((select visibility from privacy_settings ps where ps.user_id = u.id and ps.field = 'company'), 'VERIFIED_USERS') <> 'ONLY_ME'
        then a.company else null end as company,
      case when ur.role in ('FACULTY','TPO') then d.name else null end as department
    from users u
    join user_roles ur on ur.user_id = u.id and ur.is_active and ur.role in ('STUDENT','ALUMNI','FACULTY','COLLEGE_ADMIN','TPO')
    join institutions i on i.id = ur.college_id
    left join alumni a on a.user_id = u.id
    left join departments d on d.id = ur.department_id
    cross join p
    where public.is_verified()
      and (
        (ur.role in ('STUDENT','ALUMNI') and exists (select 1 from verification_requests v where v.user_id = u.id and v.status = 'APPROVED'))
        or ur.role in ('FACULTY','COLLEGE_ADMIN','TPO')
      )
      and (college is null or ur.college_id = college)
      and (p.t is null
           or u.name ilike '%' || p.t || '%'
           or u.headline ilike '%' || p.t || '%'
           or a.company ilike '%' || p.t || '%'
           or d.name ilike '%' || p.t || '%'
           -- typo match: the cheap first-letter test keeps fuzzy_score off most rows (2,000 users: ~80)
           or (left(lower(u.name), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, u.name) >= 0.4)
           or (left(lower(coalesce(u.headline, '')), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, coalesce(u.headline, '')) >= 0.4)
           or (left(lower(coalesce(a.company, '')), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, coalesce(a.company, '')) >= 0.4)
           or (left(lower(coalesce(d.name, '')), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, coalesce(d.name, '')) >= 0.4))
    order by u.id
  )
  select b.id, b.name, b.headline, b.photo_url, b.role, b.college_id, b.college_name, b.batch_year, b.company, b.department
  from base b cross join p
  order by
    case when p.t is null then 0
         when b.name ilike p.t || '%' then 3
         when b.name ilike '%' || p.t || '%'
              or coalesce(b.headline, '') ilike '%' || p.t || '%'
              or coalesce(b.company, '') ilike '%' || p.t || '%'
              or coalesce(b.department, '') ilike '%' || p.t || '%' then 2
         else 1 end desc,
    b.name
  limit least(greatest(lim, 1), 50) offset greatest(off, 0);
$$;

-- ---------------------------------------------------------------------------
-- 3. Jobs search — APPROVED jobs, ranked (title prefix → substring → fuzzy → newest), with a total.
-- ---------------------------------------------------------------------------
create or replace function public.search_jobs(p_q text default null, p_limit int default 20, p_offset int default 0)
returns table (id uuid, title text, company text, location text, created_at timestamptz, college_name text, total bigint)
language sql stable security definer set search_path = public as $$
  with p as (select nullif(trim(coalesce(p_q, '')), '') as t),
  hits as (
    select j.id, j.title, j.company, j.location, j.created_at, i.name as college_name,
      case when p.t is null then 0
           when j.title ilike p.t || '%' then 3
           when j.title ilike '%' || p.t || '%' or coalesce(j.company, '') ilike '%' || p.t || '%'
                or coalesce(j.location, '') ilike '%' || p.t || '%' then 2
           else 1 end as rnk,
      case when p.t is null then 0
           else greatest(public.fuzzy_score(p.t, j.title), public.fuzzy_score(p.t, coalesce(j.company, '')),
                         public.fuzzy_score(p.t, coalesce(j.location, ''))) end as score
    from public.jobs j
    left join public.institutions i on i.id = j.college_id
    cross join p
    where j.status = 'APPROVED'
      and (p.t is null
           or j.title ilike '%' || p.t || '%'
           or coalesce(j.company, '') ilike '%' || p.t || '%'
           or coalesce(j.location, '') ilike '%' || p.t || '%'
           or (left(lower(j.title), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, j.title) >= 0.4)
           or (left(lower(coalesce(j.company, '')), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, coalesce(j.company, '')) >= 0.4)
           or (left(lower(coalesce(j.location, '')), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, coalesce(j.location, '')) >= 0.4))
  )
  select h.id, h.title, h.company, h.location, h.created_at, h.college_name, count(*) over () as total
  from hits h
  order by h.rnk desc, h.score desc, h.created_at desc
  limit greatest(coalesce(p_limit, 20), 1) offset greatest(coalesce(p_offset, 0), 0);
$$;

-- ---------------------------------------------------------------------------
-- 4. Events search — upcoming APPROVED events, same visibility rule as the events_select policy.
-- ---------------------------------------------------------------------------
create or replace function public.search_events(p_q text default null, p_limit int default 20, p_offset int default 0)
returns table (id uuid, title text, location text, starts_at timestamptz, college_name text, total bigint)
language sql stable security definer set search_path = public as $$
  with p as (select nullif(trim(coalesce(p_q, '')), '') as t),
  hits as (
    select e.id, e.title, e.location, e.starts_at, i.name as college_name,
      case when p.t is null then 0
           when e.title ilike p.t || '%' then 3
           when e.title ilike '%' || p.t || '%' or coalesce(e.location, '') ilike '%' || p.t || '%' then 2
           else 1 end as rnk,
      case when p.t is null then 0
           else greatest(public.fuzzy_score(p.t, e.title), public.fuzzy_score(p.t, coalesce(e.location, ''))) end as score
    from public.events e
    left join public.institutions i on i.id = e.college_id
    cross join p
    where e.status = 'APPROVED'
      and e.starts_at >= now()
      and (e.visibility = 'PUBLIC' or e.college_id = any (public.my_college_ids()))
      and (p.t is null
           or e.title ilike '%' || p.t || '%'
           or coalesce(e.location, '') ilike '%' || p.t || '%'
           or (left(lower(e.title), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, e.title) >= 0.4)
           or (left(lower(coalesce(e.location, '')), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, coalesce(e.location, '')) >= 0.4))
  )
  select h.id, h.title, h.location, h.starts_at, h.college_name, count(*) over () as total
  from hits h
  order by h.rnk desc, h.score desc, h.starts_at
  limit greatest(coalesce(p_limit, 20), 1) offset greatest(coalesce(p_offset, 0), 0);
$$;

-- ---------------------------------------------------------------------------
-- 5. Autocomplete — up to 8 suggestions: kind = job | company | location | event | person.
--    People are returned ONLY to a verified member (is_verified() is false for anon), the same rule
--    as the directory. No email, no phone — name + headline only.
-- ---------------------------------------------------------------------------
create or replace function public.search_suggest(p_q text, p_limit int default 8)
returns table (kind text, value text, extra text)
language sql stable security definer set search_path = public as $$
  with p as (select nullif(trim(coalesce(p_q, '')), '') as t),
  cand as (
    select 'job'::text as kind, j.title as value, j.company as extra
    from public.jobs j cross join p
    where p.t is not null and j.status = 'APPROVED'
      and (j.title ilike '%' || p.t || '%' or (left(lower(j.title), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, j.title) >= 0.4))
    union
    select 'company', j.company, null::text from public.jobs j cross join p
    where p.t is not null and j.status = 'APPROVED' and j.company is not null
      and (j.company ilike '%' || p.t || '%' or (left(lower(j.company), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, j.company) >= 0.4))
    union
    select 'location', j.location, null::text from public.jobs j cross join p
    where p.t is not null and j.status = 'APPROVED' and j.location is not null
      and (j.location ilike '%' || p.t || '%' or (left(lower(j.location), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, j.location) >= 0.4))
    union
    select 'event', e.title, null::text from public.events e cross join p
    where p.t is not null and e.status = 'APPROVED' and e.starts_at >= now()
      and (e.visibility = 'PUBLIC' or e.college_id = any (public.my_college_ids()))
      and (e.title ilike '%' || p.t || '%' or (left(lower(e.title), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, e.title) >= 0.4))
    union
    select 'person', u.name, coalesce(u.headline, '') from public.users u cross join p
    where p.t is not null and public.is_verified() and u.name is not null
      and exists (
        select 1 from public.user_roles ur
        where ur.user_id = u.id and ur.is_active
          and (ur.role in ('FACULTY','COLLEGE_ADMIN','TPO')
               or (ur.role in ('STUDENT','ALUMNI')
                   and exists (select 1 from public.verification_requests v where v.user_id = u.id and v.status = 'APPROVED')))
      )
      and (u.name ilike '%' || p.t || '%' or (left(lower(u.name), 1) = left(lower(p.t), 1) and public.fuzzy_score(p.t, u.name) >= 0.4))
  )
  select c.kind, c.value, c.extra
  from cand c cross join p
  -- prefix matches first, then alphabetical. No similarity() in the ORDER BY: a common word like
  -- 'seed' matches 2,000 people and scoring each row cost ~500 ms (measured on the seeded DB).
  order by case when c.value ilike p.t || '%' then 0 else 1 end,
           c.kind,
           c.value
  limit least(greatest(coalesce(p_limit, 8), 1), 20);
$$;

-- ---------------------------------------------------------------------------
-- Grants — the public pages call search_jobs / search_events / search_suggest without a login.
-- ---------------------------------------------------------------------------
revoke execute on function public.search_jobs(text, int, int) from public;
grant execute on function public.search_jobs(text, int, int) to anon, authenticated;
revoke execute on function public.search_events(text, int, int) from public;
grant execute on function public.search_events(text, int, int) to anon, authenticated;
revoke execute on function public.search_suggest(text, int) from public;
grant execute on function public.search_suggest(text, int) to anon, authenticated;
grant execute on function public.fuzzy_sim(text, text) to anon, authenticated;
