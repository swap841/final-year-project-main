/**
 * FILE: src/components/mentorship/MentorSuggestions.tsx
 * PURPOSE: Dashboard card — student's top 3 mentor matches (not yet requested) with one-tap request.
 * TYPE: component (server)
 * CALLED BY: app/(app)/dashboard/page.tsx (students only)
 * CALLS: lib/supabase/server (mentor_matches RPC, mentorship_requests, mentorship_profiles + users, students.goals), MentorshipButtons → RequestMentorButton
 * EXPORTS: MentorSuggestions
 * CONTROL FLOW: rank (RPC, 12) → drop already-requested → take 3 → load profiles → card
 * SIZE: small
 */
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Card, CardHeader } from '@/components/ui/card';
import { Avatar, EmptyState } from '@/components/ui/display';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { RequestMentorButton } from '@/components/mentorship/MentorshipButtons';
import { ROLE_LABELS } from '@/lib/constants';

type Match = { mentor_id: string; score: number; matched: string[]; same_department: boolean; mentor_role: string };
type Mentor = { mentor_id: string; mentor_role: string; areas: string[] | null; user: { id: string; name: string | null; headline: string | null; photo_url: string | null } | null };

export async function MentorSuggestions({ userId }: { userId: string }) {
  const supabase = await createClient();
  const [{ data: ranked }, { data: sent }, { data: me }] = await Promise.all([
    supabase.rpc('mentor_matches', { lim: 12, off: 0 }),
    supabase.from('mentorship_requests').select('mentor_id').eq('student_id', userId),
    supabase.from('students').select('goals').eq('user_id', userId).limit(1).maybeSingle(),
  ]);
  const asked = new Set((sent ?? []).map((r: { mentor_id: string }) => r.mentor_id));
  const top = ((ranked ?? []) as Match[]).filter((m) => !asked.has(m.mentor_id)).slice(0, 3);
  const { data } = top.length ? await supabase.from('mentorship_profiles').select('mentor_id, mentor_role, areas, user:users!mentorship_profiles_mentor_id_fkey(id, name, headline, photo_url)').in('mentor_id', top.map((m) => m.mentor_id)) : { data: [] };
  const byId = new Map(((data ?? []) as unknown as Mentor[]).map((m) => [m.mentor_id, m]));
  const noGoals = !(me?.goals as string[] | null)?.length;

  return (
    <Card className="mt-6" data-testid="dash-mentor-suggestions">
      <CardHeader title="Mentors for you" description={noGoals ? 'Add your goals to get sharper matches.' : 'Matched on your branch and goals.'}
        action={<Link href="/mentorship" className="text-label-md text-secondary" data-testid="dash-mentors-all">{noGoals ? 'Set goals' : 'All mentors'}</Link>} />
      {top.length === 0 ? <EmptyState icon="handshake" title="No new mentors to suggest" description="Check back when more mentors open up for mentoring." /> : (
        <ul className="grid gap-4 md:grid-cols-3">
          {top.map((m) => {
            const p = byId.get(m.mentor_id);
            if (!p) return null;
            return (
              <li key={m.mentor_id} className="flex flex-col gap-3 rounded-xl border border-outline-variant p-4" data-testid={`dash-mentor-${m.mentor_id}`}>
                <Link href={`/profile/${p.user?.id}`} className="flex min-w-0 items-center gap-3">
                  <Avatar name={p.user?.name} src={p.user?.photo_url} size={40} />
                  <div className="min-w-0"><p className="truncate font-medium">{p.user?.name}</p>{p.user?.headline && <p className="truncate text-body-sm text-on-surface-variant">{p.user.headline}</p>}</div>
                </Link>
                {m.same_department && <p className="flex items-center gap-1 text-body-sm text-secondary"><Icon name="school" className="text-[16px]" />Same branch</p>}
                <Badge tone="soft" className="text-xs capitalize">{ROLE_LABELS[m.mentor_role as keyof typeof ROLE_LABELS] || m.mentor_role}</Badge>
                {!!p.areas?.length && <div className="flex flex-wrap gap-1.5">{p.areas.slice(0, 4).map((a) => <Badge key={a} tone={m.matched.includes(a) ? 'verified' : 'soft'}>{a}</Badge>)}</div>}
                <div className="mt-auto"><RequestMentorButton mentorId={m.mentor_id} name={p.user?.name ?? null} /></div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}