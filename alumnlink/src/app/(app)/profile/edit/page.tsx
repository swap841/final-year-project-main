/**
 * FILE: src/app/(app)/profile/edit/page.tsx
 * PURPOSE: Edit own profile (and alumni work details).
 * TYPE: page
 * CALLED BY: TopBar menu, profile page
 * CALLS: lib/permissions → requireUser, lib/supabase/server (users, alumni), components/social/ProfileForms → ProfileForm
 * EXPORTS: default EditProfilePage
 * CONTROL FLOW: load own rows → prefill form
 * SIZE: small
 */
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/display';
import { ProfileForm } from '@/components/social/ProfileForms';

export default async function EditProfilePage() {
  const s = await requireUser();
  const supabase = await createClient();
  const [{ data: u }, { data: a }] = await Promise.all([
    supabase.from('users').select('name, headline, bio, phone').eq('id', s.userId).maybeSingle(),
    supabase.from('alumni').select('company, designation, location, skills').eq('user_id', s.userId).maybeSingle(),
  ]);
  const initial = {
    name: u?.name ?? '', headline: u?.headline ?? '', bio: u?.bio ?? '', phone: u?.phone ?? '',
    company: a?.company ?? '', designation: a?.designation ?? '', location: a?.location ?? '', skills: ((a?.skills as string[] | null) ?? []).join(', '),
  };
  return (
    <>
      <PageHeader title="Edit profile" />
      <Card><ProfileForm userId={s.userId} initial={initial} isAlumni={s.roleNames.includes('ALUMNI')} /></Card>
    </>
  );
}
