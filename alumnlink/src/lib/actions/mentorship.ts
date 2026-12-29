'use server';
/**
 * FILE: src/lib/actions/mentorship.ts
 * PURPOSE: Mentorship — mentor profile (faculty/TPO/college_admin/alumni), student requests, mentor accept/decline, student withdraw.
 * TYPE: server-action
 * CALLED BY: components/mentorship/MentorshipButtons.tsx, components/mentorship/MentorProfileForm.tsx
 * CALLS: lib/permissions, lib/validators (mentorRequestSchema, mentorProfileSchema), lib/rate-limit, lib/supabase/server (RLS), lib/notify
 * EXPORTS: saveMentorProfile, saveGoals, requestMentor, respondMentorship, withdrawMentorship
 * CONTROL FLOW: validate → role check → RLS write → notify counterpart
 * SIZE: medium
 */
import { revalidatePath } from 'next/cache';
import { safeAction, userError } from '@/lib/action';
import { requireUser, requireVerified } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { goalsSchema, mentorProfileSchema, mentorRequestSchema, uuid } from '@/lib/validators';
import { rateLimit } from '@/lib/rate-limit';
import { notify } from '@/lib/notify';

const MENTOR_ROLES = ['FACULTY', 'TPO', 'COLLEGE_ADMIN', 'ALUMNI'] as const;

async function myName(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
  return data?.name ?? 'Someone';
}

async function getMentorRole(userId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('user_roles').select('role').eq('user_id', userId).eq('is_active', true).in('role', MENTOR_ROLES).limit(1).maybeSingle();
  return data?.role ?? null;
}

export async function saveMentorProfile(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    requireVerified(s);
    const mentorRole = await getMentorRole(s.userId);
    if (!mentorRole || !MENTOR_ROLES.includes(mentorRole as typeof MENTOR_ROLES[number])) {
      throw userError('Only faculty, TPO, college admins, or alumni can offer mentoring.');
    }
    const v = mentorProfileSchema.parse(input);
    const areas = (v.areas ?? '').split(',').map((x) => x.trim().slice(0, 40)).filter(Boolean).slice(0, 15);
    const supabase = await createClient();
    const { error } = await supabase.from('mentorship_profiles').upsert({ mentor_id: s.userId, mentor_role: mentorRole, available: v.available, areas, bio: v.bio, max_mentees: v.maxMentees });
    if (error) throw error;
    revalidatePath('/mentorship');
    return true;
  });
}

export async function saveGoals(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    if (!s.roleNames.includes('STUDENT')) throw userError('Only students can set mentoring goals.');
    const v = goalsSchema.parse(input);
    const goals = Array.from(new Set(v.goals.split(',').map((x) => x.trim().slice(0, 40)).filter(Boolean))).slice(0, 10);
    const supabase = await createClient();
    const { data, error } = await supabase.from('students').update({ goals }).eq('user_id', s.userId).select('user_id');
    if (error) throw error;
    if (!data?.length) throw userError('Finish student verification first.');
    revalidatePath('/mentorship');
    return true;
  });
}

export async function requestMentor(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    requireVerified(s);
    if (!s.roleNames.includes('STUDENT')) throw userError('Only students can request mentoring.');
    const rl = await rateLimit(`mentor:${s.userId}`, 10, 3_600_000, { durable: true });
    if (!rl.ok) throw userError(`Too many requests. Try again in ${Math.ceil(rl.retryAfter / 60)} min.`);
    const v = mentorRequestSchema.parse(input);
    const supabase = await createClient();
    // Verify mentor is in same university
    const { data: student } = await supabase.from('students').select('college_id').eq('user_id', s.userId).maybeSingle();
    const { data: mentorRole } = await supabase.from('user_roles').select('college_id').eq('user_id', v.mentorId).eq('is_active', true).in('role', MENTOR_ROLES).limit(1).maybeSingle();
    if (!student?.college_id || !mentorRole?.college_id) throw userError('Mentorship not available yet.');
    const { data: studentUni } = await supabase.from('institutions').select('parent_institution_id').eq('id', student.college_id).maybeSingle();
    const { data: mentorUni } = await supabase.from('institutions').select('parent_institution_id').eq('id', mentorRole.college_id).maybeSingle();
    if (!studentUni?.parent_institution_id || studentUni.parent_institution_id !== mentorUni?.parent_institution_id) {
      throw userError('You can only request mentors from your university.');
    }
    // Check mentor is available
    const { data: mentor } = await supabase.from('mentorship_profiles').select('available').eq('mentor_id', v.mentorId).maybeSingle();
    if (!mentor?.available) throw userError('This mentor is not taking requests right now.');
    const { error } = await supabase.from('mentorship_requests').insert({ student_id: s.userId, mentor_id: v.mentorId, message: v.message });
    if (error) throw error.code === '23505' ? userError('You already sent a request to this mentor.') : error.code === '42501' ? userError('This mentor is not taking requests right now.') : error;
    await notify(v.mentorId, 'mentorship.request', { title: 'New mentorship request', body: `${await myName(s.userId)} would like you as a mentor.`, url: '/mentorship?tab=received' });
    revalidatePath('/mentorship');
    return true;
  });
}

export async function respondMentorship(requestId: unknown, accept: boolean) {
  return safeAction(async () => {
    const id = uuid.parse(requestId);
    const s = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('mentorship_requests').update({ status: accept ? 'ACCEPTED' : 'DECLINED' }).eq('id', id).eq('mentor_id', s.userId).eq('status', 'PENDING').select('student_id').maybeSingle();
    if (error) throw error.message.includes('mentee limit') ? userError('You have reached your mentee limit. Raise it in your mentor profile first.') : error;
    if (!data) throw userError('Request not found.');
    await notify(data.student_id, 'mentorship.response', {
      title: accept ? 'Mentorship accepted' : 'Mentorship declined',
      body: accept ? `${await myName(s.userId)} accepted your request. Say hello!` : `${await myName(s.userId)} can't take you on right now.`,
      url: '/mentorship?tab=sent',
    });
    revalidatePath('/mentorship');
    return true;
  });
}

export async function withdrawMentorship(requestId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(requestId);
    const s = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('mentorship_requests').delete().eq('id', id).eq('student_id', s.userId).eq('status', 'PENDING').select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw userError('Request not found.');
    revalidatePath('/mentorship');
    return true;
  });
}