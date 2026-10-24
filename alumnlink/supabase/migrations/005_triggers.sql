/**
 * FILE: supabase/migrations/005_triggers.sql
 * PURPOSE: Auth→profile sync, invite auto-attach, forced PENDING status for jobs/events, conversation touch, Realtime publication.
 */
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email, name, photo_url)
  values (new.id, lower(new.email),
          coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
          new.raw_user_meta_data ->> 'avatar_url')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.accept_invite_for(p_user uuid, p_invite uuid) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.invites;
begin
  select * into inv from invites where id = p_invite and status = 'PENDING' and expires_at > now() for update;
  if not found then raise exception 'Invite is not valid'; end if;
  insert into user_roles (user_id, role, institution_id, college_id, department_id)
  values (p_user, inv.role, inv.institution_id, inv.college_id, inv.department_id)
  on conflict do nothing;
  update invites set status = 'ACCEPTED' where id = inv.id;
  insert into audit_logs (actor_id, action, entity, entity_id, meta)
  values (p_user, 'role.assigned', 'user_roles', p_user, jsonb_build_object('role', inv.role, 'invite_id', inv.id));
end $$;
revoke execute on function public.accept_invite_for(uuid, uuid) from public, anon, authenticated;

create or replace function public.attach_pending_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv record;
begin
  for inv in select id from invites where lower(email) = lower(new.email) and status = 'PENDING' and expires_at > now() loop
    perform public.accept_invite_for(new.id, inv.id);
  end loop;
  return new;
end $$;

drop trigger if exists on_public_user_created on public.users;
create trigger on_public_user_created after insert on public.users
  for each row execute function public.attach_pending_invite();

create or replace function public.force_pending_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if not exists (select 1 from user_roles where user_id = auth.uid() and is_active
                 and (role = 'SUPER_ADMIN' or (role = 'COLLEGE_ADMIN' and college_id = new.college_id))) then
    if tg_table_name = 'jobs' then
      new.status := 'PENDING'; new.reviewed_by := null; new.reviewed_at := null;
    else
      new.status := 'PENDING';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists jobs_force_pending on public.jobs;
create trigger jobs_force_pending before insert on public.jobs for each row execute function public.force_pending_status();
drop trigger if exists events_force_pending on public.events;
create trigger events_force_pending before insert on public.events for each row execute function public.force_pending_status();

create or replace function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update conversations set last_message_at = new.created_at where id = new.conversation_id;
  update conversation_members set last_read_at = new.created_at where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end $$;

drop trigger if exists messages_touch on public.messages;
create trigger messages_touch after insert on public.messages for each row execute function public.touch_conversation();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists users_touch on public.users;
create trigger users_touch before update on public.users for each row execute function public.touch_updated_at();

-- Realtime
do $$ declare t text;
begin
  foreach t in array array['messages','notifications','posts','post_likes','post_comments','connections','verification_requests'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;