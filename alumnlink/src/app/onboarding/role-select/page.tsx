/**
 * FILE: src/app/onboarding/role-select/page.tsx
 * PURPOSE: Onboarding step 1 — choose Student/Alumni and college (redirects onward if already chosen).
 * TYPE: page
 * CALLED BY: middleware redirect for users with no roles; auth/callback → homeForRoles([])
 * CALLS: lib/permissions → getSession, lib/supabase/server (institutions + departments, public select), components/onboarding/RoleSelectForm
 * EXPORTS: default RoleSelectPage
 * CONTROL FLOW: 1. session (none → /login) → 2. has staff role → home; member role → /onboarding/verify → 3. list colleges → form
 * SIZE: small
 */
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { homeForRoles } from '@/lib/constants';
import { RoleSelectForm } from '@/components/onboarding/RoleSelectForm';
import { EmptyState } from '@/components/ui/display';
import { cookies } from 'next/headers';

export default async function RoleSelectPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role: qRole } = await searchParams;
  const role = qRole ?? (await cookies()).get('al_role')?.value;
  const s = await getSession();
  if (!s) redirect('/login');
  if (s.roleNames.some((r) => r !== 'STUDENT' && r !== 'ALUMNI')) redirect(homeForRoles(s.roleNames));
  if (s.roleNames.length > 0) redirect('/onboarding/verify');
  const supabase = await createClient();
  const { data } = await supabase.from('institutions').select('id, name, city, departments!departments_college_id_fkey(id, name)').eq('type', 'COLLEGE').eq('status', 'ACTIVE').order('name').limit(500);
  const colleges = (data ?? []) as { id: string; name: string; city: string | null; departments: { id: string; name: string }[] }[];
  return (
    <div>
      <p className="font-code text-caption uppercase tracking-widest text-secondary">Step 1 of 3</p>
      <h1 className="mt-2 text-headline-xl-mobile md:text-headline-xl">Tell us who you are</h1>
      <p className="mb-8 mt-2 text-body-md text-on-surface-variant">Staff accounts (faculty, TPO, admins) are created by invitation only.</p>
      {colleges.length === 0
        ? <EmptyState icon="school" title="No colleges yet" description="Your college hasn't been added to AlumnLink. Ask your college administrator to get in touch." />
        : <RoleSelectForm colleges={colleges} defaultRole={role === 'ALUMNI' ? 'ALUMNI' : 'STUDENT'} />}
    </div>
  );
}
