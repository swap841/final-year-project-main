/**
 * FILE: supabase/rollbacks/018_pagination_rpcs_rollback.sql
 * PURPOSE: Rollback for 018_pagination_rpcs.sql — restores the 002 my_conversations() (no paging) and drops the
 *          admin_users_* RPCs and my_conversations_count().
 * TYPE: migration-rollback
 * CALLED BY: owner, manually in the SQL editor — ONLY if 018 has to be undone
 * CALLS: conversation_members, conversations, users, messages
 * EXPORTS: public.my_conversations() (002 version)
 * CONTROL FLOW: run once; the inbox page then needs the 002 signature again
 * SIZE: small
 */
drop function if exists public.my_conversations(int, int);
drop function if exists public.my_conversations_count();
drop function if exists public.admin_users_page(uuid[], text[], int, int);
drop function if exists public.admin_users_count(uuid[], text[]);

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
revoke execute on function public.my_conversations() from anon;
