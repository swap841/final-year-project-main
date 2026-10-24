/**
 * FILE: supabase/migrations/004_storage.sql
 * PURPOSE: Storage buckets + policies. First folder of every object path = auth.uid().
 */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('post-images', 'post-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('event-banners', 'event-banners', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('verification-docs', 'verification-docs', false, 8388608, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

drop policy if exists "public read images" on storage.objects;
create policy "public read images" on storage.objects for select
  using (bucket_id in ('avatars','post-images','event-banners'));

drop policy if exists "own folder insert" on storage.objects;
create policy "own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','post-images','event-banners','verification-docs') and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own folder update" on storage.objects;
create policy "own folder update" on storage.objects for update to authenticated
  using ((storage.foldername(name))[1] = auth.uid()::text)
  with check ((storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own folder delete" on storage.objects;
create policy "own folder delete" on storage.objects for delete to authenticated
  using ((storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "verification docs read" on storage.objects;
create policy "verification docs read" on storage.objects for select to authenticated
  using (
    bucket_id = 'verification-docs' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.verification_requests v
        where v.id_card_path = storage.objects.name
          and (public.has_role_in_college('FACULTY', v.college_id) or public.has_role_in_college('COLLEGE_ADMIN', v.college_id))
      )
    )
  );