'use server';
/**
 * FILE: src/lib/actions/content.ts
 * PURPOSE: Jobs + events mutations — create (forced PENDING by trigger), review (approve/reject), close job, register for event.
 * TYPE: server-action
 * CALLED BY: components/jobs/JobForm.tsx, components/events/EventForm.tsx, components/approvals/ReviewButtons.tsx, components/events/RegisterButton.tsx, app/(app)/jobs/mine
 * CALLS: lib/permissions (requireRole, requireVerified), lib/validators, lib/supabase/server (RLS writes), lib/supabase/admin (reviewers lookup), lib/notify, lib/audit
 * EXPORTS: createJob, reviewJob, closeJob, createEvent, reviewEvent, toggleRegistration
 * CONTROL FLOW: create → insert under RLS → trigger forces PENDING → notify TPO/COLLEGE_ADMIN; review → requireRole in college → update → audit → notify author
 * SIZE: medium
 */
import { revalidatePath } from 'next/cache';
import { safeAction, userError } from '@/lib/action';
import { requireRole, requireUser, requireVerified } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { eventSchema, jobSchema, statusReviewSchema, uuid } from '@/lib/validators';
import { notify } from '@/lib/notify';
import { audit } from '@/lib/audit';
import type { UserRole } from '@/types/database';

async function notifyReviewers(collegeId: string, roles: UserRole[], title: string, body: string, url: string) {
  const { data } = await createAdminClient().from('user_roles').select('user_id').eq('college_id', collegeId).in('role', roles).eq('is_active', true);
  await Promise.all((data ?? []).map((r: { user_id: string }) => notify(r.user_id, 'approval.needed', { title, body, url })));
}

export async function createJob(input: unknown) {
  return safeAction(async () => {
    const v = jobSchema.parse(input);
    const s = await requireRole(['ALUMNI', 'TPO', 'COLLEGE_ADMIN'], { collegeId: v.collegeId });
    requireVerified(s);
    const supabase = await createClient();
    const { data, error } = await supabase.from('jobs').insert({
      posted_by: s.userId, college_id: v.collegeId, title: v.title, company: v.company, description: v.description,
      location: v.location, salary_range: v.salaryRange, apply_url: v.applyUrl,
    }).select('id, status').single();
    if (error) throw error;
    if (data.status === 'PENDING') await notifyReviewers(v.collegeId, ['TPO', 'COLLEGE_ADMIN'], 'New job post to review', `${v.title} at ${v.company}`, '/tpo/jobs');
    revalidatePath('/jobs/mine');
    return data.id as string;
  });
}

export async function reviewJob(input: unknown) {
  return safeAction(async () => {
    const v = statusReviewSchema.parse(input);
    const db = createAdminClient();
    const { data: job } = await db.from('jobs').select('id, college_id, posted_by, title').eq('id', v.id).maybeSingle();
    if (!job) throw userError('Job not found.');
    const s = await requireRole(['TPO', 'COLLEGE_ADMIN'], { collegeId: job.college_id });
    const supabase = await createClient();
    const { error } = await supabase.from('jobs').update({ status: v.decision, reviewed_by: s.userId, reviewed_at: new Date().toISOString() }).eq('id', v.id);
    if (error) throw error;
    await audit(s.userId, `job.${v.decision.toLowerCase()}`, 'jobs', v.id);
    await notify(job.posted_by, 'job.reviewed', { title: `Job post ${v.decision.toLowerCase()}`, body: job.title, url: v.decision === 'APPROVED' ? `/jobs/${v.id}` : '/jobs/mine' });
    revalidatePath('/tpo/jobs');
    revalidatePath('/college-admin/jobs-approval');
    return true;
  });
}

export async function closeJob(id: unknown) {
  return safeAction(async () => {
    const jobId = uuid.parse(id);
    const s = await requireUser();
    const supabase = await createClient();
    const { data, error } = await supabase.from('jobs').update({ status: 'CLOSED' }).eq('id', jobId).eq('posted_by', s.userId).select('id');
    if (error) throw error;
    if (!data?.length) throw userError('Not allowed.');
    revalidatePath('/jobs/mine');
    return true;
  });
}

export async function createEvent(input: unknown) {
  return safeAction(async () => {
    const v = eventSchema.parse(input);
    const s = await requireRole(['FACULTY', 'TPO', 'COLLEGE_ADMIN'], { collegeId: v.collegeId });
    if (v.endsAt && new Date(v.endsAt) < new Date(v.startsAt)) throw userError('End time must be after start time.');
    const supabase = await createClient();
    const { data, error } = await supabase.from('events').insert({
      college_id: v.collegeId, created_by: s.userId, title: v.title, description: v.description, location: v.location,
      starts_at: v.startsAt, ends_at: v.endsAt ?? null, visibility: v.visibility,
    }).select('id, status').single();
    if (error) throw error;
    if (data.status === 'PENDING') await notifyReviewers(v.collegeId, ['COLLEGE_ADMIN'], 'New event to review', v.title, '/college-admin/events-approval');
    return data.id as string;
  });
}

export async function reviewEvent(input: unknown) {
  return safeAction(async () => {
    const v = statusReviewSchema.parse(input);
    const db = createAdminClient();
    const { data: ev } = await db.from('events').select('id, college_id, created_by, title').eq('id', v.id).maybeSingle();
    if (!ev) throw userError('Event not found.');
    const s = await requireRole(['COLLEGE_ADMIN'], { collegeId: ev.college_id });
    const supabase = await createClient();
    const { error } = await supabase.from('events').update({ status: v.decision }).eq('id', v.id);
    if (error) throw error;
    await audit(s.userId, `event.${v.decision.toLowerCase()}`, 'events', v.id);
    await notify(ev.created_by, 'event.reviewed', { title: `Event ${v.decision.toLowerCase()}`, body: ev.title, url: `/events/${v.id}` });
    revalidatePath('/college-admin/events-approval');
    return true;
  });
}

export async function toggleRegistration(eventId: unknown) {
  return safeAction(async () => {
    const id = uuid.parse(eventId);
    const s = await requireUser();
    requireVerified(s);
    const supabase = await createClient();
    const { data: existing } = await supabase.from('event_registrations').select('event_id').eq('event_id', id).eq('user_id', s.userId).maybeSingle();
    const { error } = existing
      ? await supabase.from('event_registrations').delete().eq('event_id', id).eq('user_id', s.userId)
      : await supabase.from('event_registrations').insert({ event_id: id, user_id: s.userId });
    if (error) throw error;
    revalidatePath(`/events/${id}`);
    return !existing;
  });
}
