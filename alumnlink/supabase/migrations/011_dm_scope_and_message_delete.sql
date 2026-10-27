/**
 * FILE: supabase/migrations/011_dm_scope_and_message_delete.sql
 * PURPOSE: Role-aware DM permission (super admin → anyone, university admin → university, college admin →
 *          peer admins + own college, members → accepted connections) and sender-only hard delete for chat messages.
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push (run after 010)
 * CALLS: 002/008 helper functions
 * EXPORTS: can_message(uuid), start_conversation(uuid) replacement, msg_delete policy
 * CONTROL FLOW: profile "Message" button → start_conversation → can_message → conversation + members
 * SIZE: small
 */

-- Sender can delete their own message (hard delete, for everyone in the chat).
drop policy if exists msg_delete on public.messages;
create policy msg_delete on public.messages for delete using (sender_id = auth.uid());

-- Realtime DELETE needs the full old row: with the default replica identity a DELETE carries only the
-- primary key, so the client's `conversation_id=eq.…` filter would drop the event and the other side
-- would keep seeing the deleted message until a reload.
alter table public.messages replica identity full;

-- Who may open a 1:1 conversation with `other`?
--   SUPER_ADMIN  → every user
--   UNIV_ADMIN   → every user in their university network
--   COLLEGE_ADMIN→ university/college admins of their network + everyone in their own college
--   FACULTY/TPO  → their own college
--   STUDENT/ALUMNI → accepted connections only
create or replace function public.can_message(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select other is not null and other <> auth.uid() and (
    public.is_super_admin()
    or public.is_connected(other)
    or (public.has_role('UNIV_ADMIN') and public.shares_college(other))
    or (public.has_role('COLLEGE_ADMIN') and (
         exists (
           select 1 from public.user_roles ur
           where ur.user_id = other and ur.is_active
             and ur.role in ('UNIV_ADMIN', 'COLLEGE_ADMIN')
             and (ur.college_id = any (public.my_network_college_ids())
                  or ur.institution_id = any (public.my_university_ids())))
         or exists (
           select 1 from public.user_roles ur
           where ur.user_id = other and ur.is_active
             and ur.college_id = any (public.my_college_ids()))))
    or ((public.has_role('FACULTY') or public.has_role('TPO')) and exists (
          select 1 from public.user_roles ur
          where ur.user_id = other and ur.is_active
            and ur.college_id = any (public.my_college_ids())))
  );
$$;
revoke execute on function public.can_message(uuid) from public, anon;
grant execute on function public.can_message(uuid) to authenticated;

-- Same RPC as before, but the gate is can_message() instead of is_connected().
create or replace function public.start_conversation(other_user uuid) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.can_message(other_user) then
    raise exception 'You cannot start a conversation with this user';
  end if;
  select m1.conversation_id into cid from conversation_members m1
    join conversation_members m2 on m2.conversation_id = m1.conversation_id
    where m1.user_id = auth.uid() and m2.user_id = other_user limit 1;
  if cid is not null then return cid; end if;
  insert into conversations default values returning id into cid;
  insert into conversation_members(conversation_id, user_id) values (cid, auth.uid()), (cid, other_user);
  return cid;
end $$;
revoke execute on function public.start_conversation(uuid) from public, anon;
grant execute on function public.start_conversation(uuid) to authenticated;
