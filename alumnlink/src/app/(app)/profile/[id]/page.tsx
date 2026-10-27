/**
 * FILE: src/app/(app)/profile/[id]/page.tsx
 * PURPOSE: Member profile — RLS limits who can view; contact fields obey privacy_settings; connect / message actions.
 * TYPE: page
 * CALLED BY: directory, connections, chat header, TopBar menu
 * CALLS: lib/permissions → requireUser, lib/supabase/server (users, alumni, students, user_roles, connections, privacy_settings), SocialButtons
 * EXPORTS: default ProfilePage
 * CONTROL FLOW: load user (RLS) → 404 if hidden → connection state → privacy filter → render
 * SIZE: medium
 */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { Avatar } from '@/components/ui/display';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ConnectButton, MessageButton } from '@/components/social/SocialButtons';
import { RequestMentorButton } from '@/components/mentorship/MentorshipButtons';
import { ROLE_LABELS } from '@/lib/constants';
import type { Alumni, AppUser, Connection, UserRole } from '@/types/database';

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const s = await requireUser();
  const supabase = await createClient();
  const [{ data: u }, { data: a }, { data: roles }, { data: conn }, { data: privacy }, { data: mentorProfile }, { data: canMessage }] = await Promise.all([
    supabase.from('users').select('*').eq('id', id).maybeSingle(),
    supabase.from('alumni').select('*').eq('user_id', id).maybeSingle(),
    supabase.from('user_roles').select('role, college:institutions!user_roles_college_id_fkey(name)').eq('user_id', id).eq('is_active', true),
    supabase.from('connections').select('*').or(`and(sender_id.eq.${s.userId},receiver_id.eq.${id}),and(sender_id.eq.${id},receiver_id.eq.${s.userId})`).maybeSingle(),
    supabase.rpc('visible_fields', { target: id }),
    supabase.from('mentorship_profiles').select('available').eq('mentor_id', id).maybeSingle(),
    supabase.rpc('can_message', { other: id }),
  ]);
  const user = u as AppUser | null;
  if (!user) notFound();
  const alumni = a as Alumni | null;
  const c = conn as Connection | null;
  const mentor = mentorProfile as { available: boolean } | null;
  const me = id === s.userId;
  const visible = new Set((privacy ?? []) as string[]);
  const roleRows = (roles ?? []) as unknown as { role: UserRole; college: { name: string } | null }[];
  const isStudent = s.roleNames.includes('STUDENT');
  const showMentorRequest = !me && alumni && mentor?.available && isStudent && s.verified && !c;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="p-6">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar name={user.name} src={user.photo_url} size={88} />
          <div className="min-w-0 flex-1">
            <h1 className="text-headline-lg" data-testid="profile-name">{user.name}</h1>
            {user.headline && <p className="text-body-lg text-on-surface-variant">{user.headline}</p>}
            <div className="mt-2 flex flex-wrap gap-1.5">{roleRows.map((r, i) => <Badge key={i} tone="verified">{ROLE_LABELS[r.role]}{r.college ? ` · ${r.college.name}` : ''}</Badge>)}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {me ? <Link href="/profile/edit" className={buttonVariants({ variant: 'outline' })} data-testid="edit-profile-link">Edit profile</Link>
              : c?.status === 'ACCEPTED' || canMessage === true ? <>
                  <MessageButton userId={id} />
                  {showMentorRequest && <RequestMentorButton mentorId={id} name={user.name} />}
                </>
                : c ? <Badge tone="pill" data-testid="connection-pending">{c.status === 'PENDING' ? 'Request pending' : 'Not connected'}</Badge>
                  : s.verified && <>
                      <ConnectButton userId={id} />
                      {showMentorRequest && <RequestMentorButton mentorId={id} name={user.name} />}
                    </>}
          </div>
        </div>
        {user.bio && <p className="mt-6 whitespace-pre-line text-body-md">{user.bio}</p>}
      </Card>
      {alumni && (
        <Card>
          <h2 className="mb-3 text-headline-sm">Experience</h2>
          <p className="flex items-center gap-2 text-body-md"><Icon name="business_center" className="text-secondary" />{visible.has('company') ? [alumni.designation, alumni.company].filter(Boolean).join(' at ') || '—' : 'Hidden'}</p>
          {alumni.location && <p className="mt-2 flex items-center gap-2 text-body-md"><Icon name="location_on" className="text-secondary" />{alumni.location}</p>}
          {alumni.batch_year && <p className="mt-2 flex items-center gap-2 text-body-md"><Icon name="school" className="text-secondary" />Batch of {alumni.batch_year}</p>}
          {!!alumni.skills?.length && <div className="mt-4 flex flex-wrap gap-1.5">{alumni.skills.map((sk) => <Badge key={sk} tone="soft">{sk}</Badge>)}</div>}
        </Card>
      )}
      <Card>
        <h2 className="mb-3 text-headline-sm">Contact</h2>
        <p className="text-body-md">Email: {visible.has('email') ? user.email : 'Hidden'}</p>
        <p className="text-body-md">Phone: {visible.has('phone') && user.phone ? user.phone : 'Hidden'}</p>
      </Card>
    </div>
  );
}
