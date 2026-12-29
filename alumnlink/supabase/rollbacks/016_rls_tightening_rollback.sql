/**
 * FILE: supabase/rollbacks/016_rls_tightening_rollback.sql
 * PURPOSE: Rollback for 016_rls_tightening.sql — restores the 003 policies (likes/comments readable by any
 *          verified user, platform_settings readable by any authenticated user).
 * TYPE: migration-rollback
 * CALLED BY: owner, manually in the SQL editor — ONLY if 016 has to be undone
 * CALLS: public.is_verified()
 * EXPORTS: policies likes_select, likes_insert, comments_select, comments_insert, ps_select (003 versions)
 * CONTROL FLOW: run once; afterwards the two leaks from AUD-21 / AUD-22 are open again
 * SIZE: small
 */
drop policy if exists likes_select on public.post_likes;
create policy likes_select on public.post_likes for select using (public.is_verified());

drop policy if exists likes_insert on public.post_likes;
create policy likes_insert on public.post_likes for insert with check (user_id = auth.uid() and public.is_verified());

drop policy if exists comments_select on public.post_comments;
create policy comments_select on public.post_comments for select using (public.is_verified());

drop policy if exists comments_insert on public.post_comments;
create policy comments_insert on public.post_comments for insert with check (author_id = auth.uid() and public.is_verified());

drop policy if exists ps_select on public.platform_settings;
create policy ps_select on public.platform_settings for select using (auth.role() = 'authenticated');
