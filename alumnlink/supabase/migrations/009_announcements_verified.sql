/**
 * FILE: supabase/migrations/009_announcements_verified.sql
 * PURPOSE: Announcements are readable only by verified members of the college's university network —
 *          an applicant who merely picked a college at onboarding (role exists, not verified) must not read them.
 * TYPE: migration
 * CALLED BY: Supabase SQL editor after 001–008
 * CALLS: public.is_verified, public.my_network_college_ids, public.is_super_admin
 * EXPORTS: ann_select (replaced)
 * CONTROL FLOW: client select → policy → is_verified() and (network match or super admin) → allow
 * SIZE: small
 */

drop policy if exists ann_select on public.announcements;
create policy ann_select on public.announcements for select using (
  public.is_verified() and (college_id = any (public.my_network_college_ids()) or public.is_super_admin())
);
