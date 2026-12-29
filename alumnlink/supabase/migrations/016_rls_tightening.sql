/**
 * FILE: supabase/migrations/016_rls_tightening.sql
 * PURPOSE: Phase 2 (AUD-21, AUD-22) — close two read leaks without weakening anything:
 *          (1) post_likes / post_comments were readable and writable by ANY verified user, whatever the
 *              college of the post. They are now scoped to the post's college (same rule as posts_select).
 *          (2) platform_settings was readable by every signed-in user. Now super admin only.
 *              The landing page reads its testimonial through the service role, so it keeps working.
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 015, in order
 * CALLS: public.is_verified(), public.my_college_ids(), public.is_super_admin()
 * EXPORTS: policies likes_select, likes_insert, comments_select, comments_insert, ps_select (replaced)
 * CONTROL FLOW: applied once; rollback: supabase/rollbacks/016_rls_tightening_rollback.sql;
 *               test: supabase/tests/016_rls_tightening.sql
 * SIZE: small
 */

-- ---------------------------------------------------------------------------
-- AUD-22: likes and comments follow the college of the post they belong to.
-- ---------------------------------------------------------------------------
drop policy if exists likes_select on public.post_likes;
create policy likes_select on public.post_likes for select using (
  public.is_verified() and exists (
    select 1 from public.posts p
    where p.id = post_likes.post_id
      and (p.college_id = any (public.my_college_ids()) or public.is_super_admin())
  )
);

drop policy if exists likes_insert on public.post_likes;
create policy likes_insert on public.post_likes for insert with check (
  user_id = auth.uid() and public.is_verified() and exists (
    select 1 from public.posts p
    where p.id = post_likes.post_id
      and (p.college_id = any (public.my_college_ids()) or public.is_super_admin())
  )
);

drop policy if exists comments_select on public.post_comments;
create policy comments_select on public.post_comments for select using (
  public.is_verified() and exists (
    select 1 from public.posts p
    where p.id = post_comments.post_id
      and (p.college_id = any (public.my_college_ids()) or public.is_super_admin())
  )
);

drop policy if exists comments_insert on public.post_comments;
create policy comments_insert on public.post_comments for insert with check (
  author_id = auth.uid() and public.is_verified() and exists (
    select 1 from public.posts p
    where p.id = post_comments.post_id
      and (p.college_id = any (public.my_college_ids()) or public.is_super_admin())
  )
);

-- ---------------------------------------------------------------------------
-- AUD-21: platform settings (testimonial, flags) are for the super admin only.
-- The public landing page reads the testimonial with the service role, so it is unaffected.
-- ---------------------------------------------------------------------------
drop policy if exists ps_select on public.platform_settings;
create policy ps_select on public.platform_settings for select using (public.is_super_admin());
