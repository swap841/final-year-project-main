/**
 * FILE: supabase/migrations/018_pagination_rpcs.sql
 * PURPOSE: Phase 3 — paginate the inbox and the admin user lists in SQL instead of loading every row.
 *          my_conversations() gains p_limit/p_offset (defaults 20/0, so the old call still works) plus a
 *          my_conversations_count(); admin_users_page()/admin_users_count() return one page of user ids
 *          (distinct users, role filter applied in SQL) for the admin user tables.
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 017, in order
 * CALLS: conversation_members, conversations, users, user_roles
 * EXPORTS: my_conversations(int,int), my_conversations_count(), admin_users_page(uuid[],text[],int,int),
 *          admin_users_count(uuid[],text[])
 * CONTROL FLOW: app page → rpc(..., {p_limit, p_offset}) + count → Pagination component
 *               rollback: supabase/rollbacks/018_pagination_rpcs_rollback.sql
 *               test: supabase/tests/018_pagination_rpcs.sql
 * SIZE: small
 */

-- ---------------------------------------------------------------------------
-- Inbox: the same rows as 002, with a window.
-- ---------------------------------------------------------------------------
drop function if exists public.my_conversations();

create or replace function public.my_conversations(p_limit int default 20, p_offset int default 0) returns table (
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
  order by c.last_message_at desc nulls last
  limit greatest(coalesce(p_limit, 20), 1) offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.my_conversations_count() returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from conversation_members me where me.user_id = auth.uid();
$$;

revoke execute on function public.my_conversations(int, int) from public, anon;
grant execute on function public.my_conversations(int, int) to authenticated;
revoke execute on function public.my_conversations_count() from public, anon;
grant execute on function public.my_conversations_count() to authenticated;

-- ---------------------------------------------------------------------------
-- Admin user lists: one page of distinct user ids inside a set of colleges, optional role filter.
-- Service role only (the admin actions call requireRole() first, then use the service-role client).
-- p_colleges null = every college (SUPER_ADMIN); p_roles null = every role.
-- ---------------------------------------------------------------------------
create or replace function public.admin_users_page(p_colleges uuid[], p_roles text[], p_limit int, p_offset int)
returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select ur.user_id
  from public.user_roles ur
  where ur.is_active
    and (p_colleges is null or ur.college_id = any (p_colleges))
    and (p_roles is null or ur.role::text = any (p_roles))
  group by ur.user_id
  order by ur.user_id
  limit greatest(coalesce(p_limit, 20), 1) offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.admin_users_count(p_colleges uuid[], p_roles text[]) returns bigint
language sql stable security definer set search_path = public as $$
  select count(distinct ur.user_id)
  from public.user_roles ur
  where ur.is_active
    and (p_colleges is null or ur.college_id = any (p_colleges))
    and (p_roles is null or ur.role::text = any (p_roles));
$$;

revoke execute on function public.admin_users_page(uuid[], text[], int, int) from public, anon, authenticated;
grant execute on function public.admin_users_page(uuid[], text[], int, int) to service_role;
revoke execute on function public.admin_users_count(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.admin_users_count(uuid[], text[]) to service_role;
