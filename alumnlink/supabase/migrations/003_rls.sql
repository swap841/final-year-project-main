/**
 * FILE: supabase/migrations/003_rls.sql
 * PURPOSE: Enable RLS on every table (default deny) and add explicit tenant-scoped policies via 002 helpers.
 */
do $$ declare t text;
begin
  foreach t in array array['institutions','departments','users','user_roles','invites','students','alumni','verification_requests',
    'connections','conversations','conversation_members','messages','posts','post_likes','post_comments','jobs','events',
    'event_registrations','mentorship_profiles','mentorship_requests','notifications','privacy_settings','fcm_tokens',
    'announcements','platform_settings','audit_logs','payment_gateways','donations','payment_events']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- institutions
create policy inst_select on public.institutions for select using (true);
create policy inst_insert on public.institutions for insert with check (
  public.is_super_admin() or (type = 'COLLEGE' and public.is_univ_admin_of(parent_institution_id)));
create policy inst_update on public.institutions for update
  using (public.is_super_admin() or (type = 'COLLEGE' and public.is_univ_admin_of(parent_institution_id)))
  with check (public.is_super_admin() or (type = 'COLLEGE' and public.is_univ_admin_of(parent_institution_id)));
create policy inst_delete on public.institutions for delete using (
  public.is_super_admin() or (type = 'COLLEGE' and public.is_univ_admin_of(parent_institution_id)));

-- departments
create policy dept_select on public.departments for select using (true);
create policy dept_write on public.departments for all
  using (public.is_super_admin() or public.has_role_in_college('COLLEGE_ADMIN', college_id) or public.is_univ_admin_of_college(college_id))
  with check (public.is_super_admin() or public.has_role_in_college('COLLEGE_ADMIN', college_id) or public.is_univ_admin_of_college(college_id));

-- users
create policy users_select on public.users for select using (
  id = auth.uid() or public.is_super_admin() or (public.is_verified() and public.shares_college(id)));
create policy users_update on public.users for update using (id = auth.uid()) with check (id = auth.uid());

-- user_roles (read only for clients)
create policy roles_select_own on public.user_roles for select using (user_id = auth.uid());
create policy roles_select_scope on public.user_roles for select using (
  public.is_super_admin()
  or (college_id is not null and public.is_staff_of_college(college_id))
  or (institution_id is not null and public.is_univ_admin_of(institution_id))
  or (public.is_verified() and college_id = any (public.my_college_ids())));

-- invites
create policy invites_select on public.invites for select using (
  public.is_super_admin()
  or invited_by = auth.uid()
  or (college_id is not null and public.has_role_in_college('COLLEGE_ADMIN', college_id))
  or (institution_id is not null and public.is_univ_admin_of(institution_id))
  or (status = 'PENDING' and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))));

-- students / alumni
create policy students_select on public.students for select using (
  user_id = auth.uid() or public.is_staff_of_college(college_id) or (public.is_verified() and college_id = any (public.my_college_ids())));
create policy students_insert on public.students for insert with check (user_id = auth.uid());
create policy students_update on public.students for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy alumni_select on public.alumni for select using (
  user_id = auth.uid() or public.is_staff_of_college(college_id) or (public.is_verified() and college_id = any (public.my_college_ids())));
create policy alumni_insert on public.alumni for insert with check (user_id = auth.uid());
create policy alumni_update on public.alumni for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- verification_requests
create policy vr_select on public.verification_requests for select using (
  user_id = auth.uid() or public.is_super_admin()
  or public.has_role_in_college('FACULTY', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id)
  or public.is_univ_admin_of_college(college_id));
create policy vr_insert on public.verification_requests for insert with check (
  user_id = auth.uid() and status = 'PENDING' and reviewed_by is null and reviewed_at is null);
create policy vr_update on public.verification_requests for update
  using (public.has_role_in_college('FACULTY', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id))
  with check ((public.has_role_in_college('FACULTY', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id)) and user_id <> auth.uid());

-- connections
create policy conn_select on public.connections for select using (auth.uid() in (sender_id, receiver_id));
create policy conn_insert on public.connections for insert with check (
  sender_id = auth.uid() and status = 'PENDING' and public.is_verified() and public.shares_college(receiver_id));
create policy conn_update on public.connections for update
  using (receiver_id = auth.uid())
  with check (receiver_id = auth.uid() and status in ('ACCEPTED','REJECTED'));
create policy conn_delete on public.connections for delete using (auth.uid() in (sender_id, receiver_id));

-- conversations / members / messages
create policy convo_select on public.conversations for select using (public.is_conv_member(id));
create policy cm_select on public.conversation_members for select using (public.is_conv_member(conversation_id));
create policy cm_update_self on public.conversation_members for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy msg_select on public.messages for select using (public.is_conv_member(conversation_id));
create policy msg_insert on public.messages for insert with check (sender_id = auth.uid() and public.is_conv_member(conversation_id));

-- posts / likes / comments
create policy posts_select on public.posts for select using (public.is_verified() and (college_id = any (public.my_college_ids()) or public.is_super_admin()));
create policy posts_insert on public.posts for insert with check (author_id = auth.uid() and public.is_verified() and college_id = any (public.my_college_ids()));
create policy posts_update on public.posts for update using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy posts_delete on public.posts for delete using (author_id = auth.uid() or public.is_staff_of_college(college_id));
create policy likes_select on public.post_likes for select using (public.is_verified());
create policy likes_insert on public.post_likes for insert with check (user_id = auth.uid() and public.is_verified());
create policy likes_delete on public.post_likes for delete using (user_id = auth.uid());
create policy comments_select on public.post_comments for select using (public.is_verified());
create policy comments_insert on public.post_comments for insert with check (author_id = auth.uid() and public.is_verified());
create policy comments_update on public.post_comments for update using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy comments_delete on public.post_comments for delete using (author_id = auth.uid());

-- jobs
create policy jobs_select on public.jobs for select using (status = 'APPROVED' or posted_by = auth.uid() or public.is_staff_of_college(college_id));
create policy jobs_insert on public.jobs for insert with check (
  posted_by = auth.uid() and (public.has_role_in_college('ALUMNI', college_id) or public.has_role_in_college('TPO', college_id)) and public.is_verified());
create policy jobs_update_owner on public.jobs for update
  using (posted_by = auth.uid() and status in ('PENDING','APPROVED'))
  with check (posted_by = auth.uid() and status in ('PENDING','CLOSED'));
create policy jobs_update_review on public.jobs for update
  using (public.has_role_in_college('TPO', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id))
  with check (public.has_role_in_college('TPO', college_id) or public.has_role_in_college('COLLEGE_ADMIN', college_id));

-- events
create policy events_select on public.events for select using (
  (status in ('APPROVED','COMPLETED') and (visibility = 'PUBLIC' or college_id = any (public.my_college_ids())))
  or created_by = auth.uid() or public.is_staff_of_college(college_id));
create policy events_insert on public.events for insert with check (
  created_by = auth.uid() and (public.has_role_in_college('FACULTY', college_id) or public.has_role_in_college('TPO', college_id)
    or public.has_role_in_college('COLLEGE_ADMIN', college_id)));
create policy events_update_review on public.events for update
  using (public.has_role_in_college('COLLEGE_ADMIN', college_id))
  with check (public.has_role_in_college('COLLEGE_ADMIN', college_id));

-- event_registrations
create policy er_select on public.event_registrations for select using (
  user_id = auth.uid() or exists (select 1 from public.events e where e.id = event_id and (e.created_by = auth.uid() or public.is_staff_of_college(e.college_id))));
create policy er_insert on public.event_registrations for insert with check (
  user_id = auth.uid() and exists (select 1 from public.events e where e.id = event_id and e.status = 'APPROVED'));
create policy er_delete on public.event_registrations for delete using (user_id = auth.uid());

-- mentorship (uses mentor_id — 006 replaces these with stricter versions)
create policy mp_select on public.mentorship_profiles for select using (
  mentor_id = auth.uid()
  or (public.is_verified() and public.shares_college(mentor_id))
);
create policy mp_write on public.mentorship_profiles for all using (mentor_id = auth.uid())
  with check (mentor_id = auth.uid() and public.has_role('ALUMNI'));
create policy mr_select on public.mentorship_requests for select using (auth.uid() in (student_id, mentor_id));
create policy mr_insert on public.mentorship_requests for insert with check (student_id = auth.uid() and status = 'PENDING' and public.is_verified());
create policy mr_update on public.mentorship_requests for update using (mentor_id = auth.uid()) with check (mentor_id = auth.uid());

-- notifications
create policy notif_select on public.notifications for select using (user_id = auth.uid());
create policy notif_update on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete using (user_id = auth.uid());

-- privacy / fcm
create policy privacy_all on public.privacy_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy fcm_all on public.fcm_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- announcements
create policy ann_select on public.announcements for select using (college_id = any (public.my_college_ids()) or public.is_super_admin());
create policy ann_write on public.announcements for all
  using (public.has_role_in_college('COLLEGE_ADMIN', college_id) or public.has_role_in_college('FACULTY', college_id))
  with check (author_id = auth.uid() and (public.has_role_in_college('COLLEGE_ADMIN', college_id) or public.has_role_in_college('FACULTY', college_id)));

-- platform settings / audit
create policy ps_select on public.platform_settings for select using (auth.role() = 'authenticated');
create policy ps_write on public.platform_settings for all using (public.is_super_admin()) with check (public.is_super_admin());
create policy audit_select on public.audit_logs for select using (public.is_super_admin());

-- payments
create policy pg_select on public.payment_gateways for select using (
  (is_enabled and auth.role() = 'authenticated') or public.is_super_admin() or (college_id is not null and public.has_role_in_college('COLLEGE_ADMIN', college_id)));
create policy pg_write on public.payment_gateways for all
  using ((college_id is null and public.is_super_admin()) or (college_id is not null and public.has_role_in_college('COLLEGE_ADMIN', college_id)))
  with check ((college_id is null and public.is_super_admin()) or (college_id is not null and public.has_role_in_college('COLLEGE_ADMIN', college_id)));
create policy don_select on public.donations for select using (
  donor_id = auth.uid() or public.has_role_in_college('COLLEGE_ADMIN', college_id) or public.is_super_admin());
-- payment_events: no policies → service role only.