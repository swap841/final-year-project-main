/**
 * FILE: src/app/(app)/mentorship/page.tsx
 * PURPOSE: Mentorship hub — students find mentors and track requests; mentors (faculty/TPO/college_admin/alumni) manage requests and profile.
 * TYPE: page
 * CALLED BY: sidebar nav (Mentorship; gated to STUDENT/ALUMNI/FACULTY/TPO/COLLEGE_ADMIN in ROLE_GATES), notification urls
 * CALLS: lib/permissions → requireUser, lib/supabase/server (mentorship_profiles, mentorship_requests, user_roles; RLS), mentorship components, SocialButtons → MessageButton
 * EXPORTS: default MentorshipPage
 * CONTROL FLOW: role → tabs → tab loader (find: mentor_matches RPC ranks by branch + goals) → list (paginated) → actions
 * SIZE: medium
 */
import Link from 'next/link';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Tabs } from '@/components/ui/tabs';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/display';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Pagination, pageRange } from '@/components/ui/table';
import { MessageButton } from '@/components/social/SocialButtons';
import { MentorRespondButtons, RequestMentorButton, WithdrawRequestButton } from '@/components/mentorship/MentorshipButtons';
import { MentorProfileForm } from '@/components/mentorship/MentorProfileForm';
import { GoalsForm } from '@/components/mentorship/GoalsForm';
import { timeAgo } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { ROLE_LABELS } from '@/lib/constants';

type Person = { id: string; name: string | null; headline: string | null; photo_url: string | null };
type Mentor = { mentor_id: string; mentor_role: string; areas: string[] | null; bio: string | null; user: Person | null };
type Match = { mentor_id: string; score: number; matched: string[]; same_department: boolean; mentor_role: string };
// Updated Req type to handle the nested users object from the students table
type Req = { id: string; status: string; message: string | null; created_at: string; person: Person | { users: Person } | null };

const STUDENT_TABS = [{ value: 'find', label: 'Find mentors' }, { value: 'sent', label: 'My requests' }];
const MENTOR_TABS = [{ value: 'received', label: 'Requests' }, { value: 'profile', label: 'Mentor profile' }];

function PersonLink({ p, sub }: { p: Person | null; sub?: string | null }) {
  return (
    <Link href={`/profile/${p?.id}`} className="flex min-w-0 items-center gap-3">
      <Avatar name={p?.name} src={p?.photo_url} size={44} />
      <div className="min-w-0"><p className="truncate font-medium">{p?.name}</p>{sub && <p className="truncate text-body-sm text-on-surface-variant">{sub}</p>}</div>
    </Link>
  );
}

function roleTabs(roleNames: string[]) {
  const tabs: { value: string; label: string }[] = [];
  if (roleNames.includes('STUDENT')) tabs.push(...STUDENT_TABS);
  if (roleNames.some((r) => ['ALUMNI', 'FACULTY', 'TPO', 'COLLEGE_ADMIN'].includes(r))) tabs.push(...MENTOR_TABS);
  return tabs;
}

export default async function MentorshipPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const sp = await searchParams;
  const s = await requireUser();
  const tabs = roleTabs(s.roleNames);
  const tab = tabs.find((t) => t.value === sp.tab)?.value ?? tabs[0]?.value;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();
  let body: React.ReactNode = null;
  let total = 0;

  if (tab === 'find') {
    const [{ data: ranked }, { count }, { data: me }] = await Promise.all([
      supabase.rpc('mentor_matches', { lim: to - from + 1, off: from }),
      supabase.from('mentorship_profiles').select('mentor_id', { count: 'exact', head: true }).eq('available', true).neq('mentor_id', s.userId),
      supabase.from('students').select('goals, department:departments(name)').eq('user_id', s.userId).limit(1).maybeSingle(),
    ]);
    const matches = (ranked ?? []) as Match[];
    const ids = matches.map((m) => m.mentor_id);
    const { data } = ids.length ? await supabase.from('mentorship_profiles').select('mentor_id, mentor_role, areas, bio, user:users!mentorship_profiles_mentor_id_fkey(id, name, headline, photo_url)').in('mentor_id', ids) : { data: [] };
    const byId = new Map(((data ?? []) as unknown as Mentor[]).map((m) => [m.mentor_id, m]));
    const mentors = ids.map((id) => byId.get(id)).filter((m): m is Mentor => !!m);
    const matchOf = new Map(matches.map((m) => [m.mentor_id, m]));
    const student = me as unknown as { goals: string[] | null; department: { name: string } | null } | null;
    total = count ?? 0;
    const [{ data: mine }, { data: userRoles }] = ids.length ? await Promise.all([
      supabase.from('mentorship_requests').select('mentor_id, status').eq('student_id', s.userId).in('mentor_id', ids),
      supabase.from('user_roles').select('user_id, role').in('user_id', ids).eq('is_active', true).in('role', ['FACULTY', 'TPO', 'COLLEGE_ADMIN', 'ALUMNI']),
    ]) : [{ data: [] }, { data: [] }];
    const status = new Map((mine ?? []).map((r: { mentor_id: string; status: string }) => [r.mentor_id, r.status]));
    const roleMap = new Map((userRoles ?? []).map((r: { user_id: string; role: string }) => [r.user_id, r.role]));
    const goalsForm = <GoalsForm goals={student?.goals ?? []} branch={student?.department?.name ?? null} />;
    body = mentors.length === 0 ? <>{goalsForm}<EmptyState icon="handshake" title="No mentors available yet" description="Faculty, TPOs, college admins, and alumni from your university appear here once they open up for mentoring." /></> : (<>{goalsForm}
      <ul className="grid gap-4 md:grid-cols-2" data-testid="mentors-list">
        {mentors.map((m) => {
          const match = matchOf.get(m.mentor_id);
          const role = roleMap.get(m.mentor_id) ?? m.mentor_role;
          return (
            <li key={m.mentor_id} className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-5" data-testid={`mentor-${m.mentor_id}`}>
              <div className="flex items-start justify-between gap-2">
                <PersonLink p={m.user} sub={role ? ROLE_LABELS[role as keyof typeof ROLE_LABELS] : m.user?.headline} />
                {(match?.score ?? 0) > 0 && <Badge tone="verified" className="shrink-0" data-testid={`mentor-match-${m.mentor_id}`}><Icon name="auto_awesome" className="text-[14px]" />Good match</Badge>}
              </div>
              {match?.same_department && <p className="flex items-center gap-1 text-body-sm text-secondary" data-testid={`mentor-same-branch-${m.mentor_id}`}><Icon name="school" className="text-[16px]" />Same branch as you</p>}
              {m.bio && <p className="line-clamp-3 text-body-sm text-on-surface-variant">{m.bio}</p>}
              {!!m.areas?.length && <div className="flex flex-wrap gap-1.5">{m.areas.map((a) => <Badge key={a} tone={match?.matched.includes(a) ? 'verified' : 'soft'}>{a}</Badge>)}</div>}
              <div className="mt-auto">{status.has(m.mentor_id) ? <StatusBadge status={status.get(m.mentor_id) as string} /> : <RequestMentorButton mentorId={m.mentor_id} name={m.user?.name ?? null} />}</div>
            </li>
          );
        })}
      </ul></>
    );
  } else if (tab === 'sent' || tab === 'received') {
    const sent = tab === 'sent';
    // Fixed: student_id joins to students table, so we must traverse students -> users
    const embed = sent 
      ? 'person:users!mentorship_requests_mentor_id_fkey(id, name, headline, photo_url)' 
      : 'person:students!mentorship_requests_student_id_fkey(user_id, users!students_user_id_fkey(id, name, headline, photo_url))';
      
    const { data, count } = await supabase.from('mentorship_requests').select(`id, status, message, created_at, ${embed}`, { count: 'exact' })
      .eq(sent ? 'student_id' : 'mentor_id', s.userId).order('created_at', { ascending: false }).range(from, to);
    const rows = (data ?? []) as unknown as Req[];
    total = count ?? 0;
    
    body = rows.length === 0 ? <EmptyState icon="handshake" title={sent ? 'No requests sent yet' : 'No requests yet'} description={sent ? 'Find a mentor and send a short note.' : 'Turn on mentoring in your mentor profile so students can find you.'}
      action={<Link href={`/mentorship?tab=${sent ? 'find' : 'profile'}`} className="text-secondary underline">{sent ? 'Find mentors' : 'Open mentor profile'}</Link>} /> : (
      <ul className="space-y-3" data-testid={`mentorship-${tab}-list`}>
        {rows.map((r) => {
          // Safely extract the person whether it's directly provided (sent) or nested (received)
          const person = r.person && 'users' in r.person ? r.person.users : r.person;
          
          return (
            <li key={r.id} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4" data-testid={`mentorship-request-${r.id}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <PersonLink p={person} sub={`${person?.headline ? `${person.headline} · ` : ''}${timeAgo(r.created_at)}`} />
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  {r.status === 'PENDING' && (sent ? <WithdrawRequestButton requestId={r.id} /> : <MentorRespondButtons requestId={r.id} />)}
                  {r.status === 'ACCEPTED' && person && <MessageButton userId={person.id} />}
                </div>
              </div>
              {r.message && <p className="mt-3 whitespace-pre-line rounded-lg bg-surface-container px-3 py-2 text-body-sm">{r.message}</p>}
            </li>
          );
        })}
      </ul>
    );
  } else if (tab === 'profile') {
    const { data } = await supabase.from('mentorship_profiles').select('available, areas, bio, max_mentees').eq('mentor_id', s.userId).maybeSingle();
    body = <MentorProfileForm initial={data} />;
  }

  return (
    <>
      <PageHeader title="Mentorship" description="Verified mentors (faculty, TPOs, college admins, alumni) guiding students from their own university network." />
      {tabs.length > 0 ? <Tabs tabs={tabs} active={tab as string} basePath="/mentorship" /> : <EmptyState icon="handshake" title="Mentorship is for students and mentors" />}
      {body}
      {(tab === 'find' || tab === 'sent' || tab === 'received') && <Pagination page={page} total={total} basePath="/mentorship" params={{ tab: tab as string }} />}
    </>
  );
}