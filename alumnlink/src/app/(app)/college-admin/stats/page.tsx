/**
 * FILE: src/app/(app)/college-admin/stats/page.tsx
 * PURPOSE: COLLEGE_ADMIN home — live college counts and quick links to queues.
 * TYPE: page
 * CALLED BY: ROLE_HOME.COLLEGE_ADMIN
 * CALLS: lib/scope → collegeScope/countOf, lib/supabase/admin → rpc donation_summary
 * EXPORTS: default CollegeStatsPage
 * CONTROL FLOW: scope → parallel counts → stat cards
 * SIZE: small
 */
import Link from 'next/link';
import { collegeScope, countOf } from '@/lib/scope';
import { createAdminClient } from '@/lib/supabase/admin';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/display';
import { CollegeSwitcher } from '@/components/admin/CollegeSwitcher';
import { formatINR } from '@/lib/utils';

export default async function CollegeStatsPage({ searchParams }: { searchParams: Promise<{ college?: string }> }) {
  const { collegeId, colleges } = await collegeScope(['COLLEGE_ADMIN'], (await searchParams).college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  const c = { college_id: collegeId };
  const [students, alumni, pendingV, pendingJobs, pendingEvents, staff, don] = await Promise.all([
    countOf('students', c), countOf('alumni', c), countOf('verification_requests', { ...c, status: 'PENDING' }),
    countOf('jobs', { ...c, status: 'PENDING' }), countOf('events', { ...c, status: 'PENDING' }),
    countOf('user_roles', { ...c, role: ['FACULTY', 'TPO'], is_active: true }),
    createAdminClient().rpc('donation_summary', { cid: collegeId }),
  ]);
  const d = (don.data ?? { paid_paise: 0, donors: 0 }) as { paid_paise: number; donors: number };
  const name = colleges.find((x) => x.id === collegeId)?.name;
  return (
    <>
      <PageHeader title={name ?? 'College'} description="Live overview." action={<CollegeSwitcher colleges={colleges} current={collegeId} />} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Students" value={students} icon="school" testId="college-stat-students" />
        <StatCard label="Alumni" value={alumni} icon="workspace_premium" testId="college-stat-alumni" />
        <StatCard label="Active staff" value={staff} icon="badge" />
        <StatCard label="Donations" value={formatINR(d.paid_paise)} hint={`${d.donors} donors`} icon="volunteer_activism" />
      </div>
      <h2 className="mb-3 mt-8 text-headline-sm">Waiting for you</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {[{ h: '/faculty/verification-queue', l: 'Verifications', v: pendingV }, { h: '/college-admin/jobs-approval', l: 'Job posts', v: pendingJobs }, { h: '/college-admin/events-approval', l: 'Events', v: pendingEvents }].map((x) => (
          <Link key={x.h} href={x.h} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 hover:border-secondary" data-testid={`queue-link-${x.l.toLowerCase().replace(' ', '-')}`}>
            <p className="text-label-md text-on-surface-variant">{x.l}</p><p className="mt-2 text-headline-lg">{x.v}</p><p className="text-body-sm text-secondary">Review →</p>
          </Link>
        ))}
      </div>
    </>
  );
}
