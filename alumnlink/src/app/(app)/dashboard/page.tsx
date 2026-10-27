/**
 * FILE: src/app/(app)/dashboard/page.tsx
 * PURPOSE: Student / Alumni home — live personal counts, latest approved jobs and upcoming events of own college.
 * TYPE: page
 * CALLED BY: ROLE_HOME.STUDENT/ALUMNI, verification approval notification
 * CALLS: lib/permissions → requireUser/collegeIdsFor, lib/supabase/server (connections, notifications, jobs, events counts + lists), mentorship/MentorSuggestions (students), notifications/PushPrompt (banner)
 * EXPORTS: default DashboardPage
 * CONTROL FLOW: parallel count/list queries under RLS → cards
 * SIZE: medium
 */
import Link from 'next/link';
import { collegeIdsFor, requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/display';
import { buttonVariants } from '@/components/ui/button';
import { formatDateTime, timeAgo } from '@/lib/utils';
import { MentorSuggestions } from '@/components/mentorship/MentorSuggestions';
import { PushPrompt } from '@/components/notifications/PushPrompt';

export default async function DashboardPage() {
  const s = await requireUser();
  const supabase = await createClient();
  const colleges = collegeIdsFor(s).concat('00000000-0000-0000-0000-000000000000');
  const head = { count: 'exact' as const, head: true };
  const [{ data: me }, conn, pendingIn, unread, { data: jobs }, { data: events }] = await Promise.all([
    supabase.from('users').select('name').eq('id', s.userId).maybeSingle(),
    supabase.from('connections').select('id', head).eq('status', 'ACCEPTED'),
    supabase.from('connections').select('id', head).eq('status', 'PENDING').eq('receiver_id', s.userId),
    supabase.from('notifications').select('id', head).eq('user_id', s.userId).eq('is_read', false),
    supabase.from('jobs').select('id, title, company, created_at').eq('status', 'APPROVED').in('college_id', colleges).order('created_at', { ascending: false }).limit(5),
    supabase.from('events').select('id, title, starts_at').eq('status', 'APPROVED').in('college_id', colleges).gte('starts_at', new Date().toISOString()).order('starts_at').limit(5),
  ]);
  const isAlumni = s.roleNames.includes('ALUMNI');
  return (
    <>
      <PageHeader title={`Hello${me?.name ? `, ${me.name.split(' ')[0]}` : ''}`} description="Here's what's happening in your college network."
        action={isAlumni ? <Link href="/jobs/new" className={buttonVariants()} data-testid="dashboard-post-job">Post a job</Link> : <Link href="/directory" className={buttonVariants()} data-testid="dashboard-find-alumni">Find alumni</Link>} />
      <PushPrompt banner />
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Connections" value={conn.count ?? 0} icon="diversity_3" testId="dash-stat-connections" />
        <StatCard label="Requests" value={pendingIn.count ?? 0} icon="person_add" testId="dash-stat-requests" />
        <StatCard label="Unread alerts" value={unread.count ?? 0} icon="notifications" testId="dash-stat-unread" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Latest jobs" action={<Link href="/jobs" className="text-label-md text-secondary">All jobs</Link>} />
          {!jobs?.length ? <EmptyState icon="work" title="No jobs yet" /> : <ul className="space-y-3">{jobs.map((j) => (
            <li key={j.id}><Link href={`/jobs/${j.id}`} className="block hover:underline"><span className="font-medium">{j.title}</span> <span className="text-on-surface-variant">· {j.company}</span></Link><p className="text-caption text-outline">{timeAgo(j.created_at)}</p></li>
          ))}</ul>}
        </Card>
        <Card>
          <CardHeader title="Upcoming events" action={<Link href="/events" className="text-label-md text-secondary">All events</Link>} />
          {!events?.length ? <EmptyState icon="event" title="No upcoming events" /> : <ul className="space-y-3">{events.map((e) => (
            <li key={e.id}><Link href={`/events/${e.id}`} className="block font-medium hover:underline">{e.title}</Link><p className="text-caption text-outline">{formatDateTime(e.starts_at)}</p></li>
          ))}</ul>}
        </Card>
      </div>
      {s.roleNames.includes('STUDENT') && s.verified && <MentorSuggestions userId={s.userId} />}
    </>
  );
}
