'use server';
/**
 * FILE: src/lib/actions/onboarding.ts
 * PURPOSE: Student/Alumni self-onboarding — choose role + college, submit verification request.
 * TYPE: server-action
 * CALLED BY: components/onboarding/RoleSelectForm.tsx → chooseRole, components/onboarding/VerifyForm.tsx → submitVerification
 * CALLS: lib/permissions → requireUser, lib/validators, lib/supabase/server (RLS), lib/supabase/admin (user_roles insert — member roles only), lib/notify
 * EXPORTS: chooseRole(input), submitVerification(input)
 * CONTROL FLOW: chooseRole: validate → college must be COLLEGE → admin inserts user_roles STUDENT/ALUMNI (never staff) → students/alumni row (RLS self)
 *               submitVerification: validate → find member role → insert verification_requests (RLS: own, PENDING) → update users → notify faculty of college
 * SIZE: medium
 */
import { revalidatePath } from 'next/cache';
import { safeAction, userError } from '@/lib/action';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { onboardingSchema, verificationSchema } from '@/lib/validators';
import { notify } from '@/lib/notify';

export async function chooseRole(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    const v = onboardingSchema.parse(input);
    if (s.roles.some((r) => r.role === 'STUDENT' || r.role === 'ALUMNI')) throw userError('You have already chosen a role.');
    const admin = createAdminClient();
    const { data: college } = await admin.from('institutions').select('id, parent_institution_id, type').eq('id', v.collegeId).maybeSingle();
    if (!college || college.type !== 'COLLEGE') throw userError('Please pick a valid college.');
    if (v.departmentId) {
      const { data: d } = await admin.from('departments').select('id').eq('id', v.departmentId).eq('college_id', v.collegeId).maybeSingle();
      if (!d) throw userError('Department does not belong to this college.');
    }
    const { error } = await admin.from('user_roles').insert({
      user_id: s.userId, role: v.role, institution_id: college.parent_institution_id, college_id: v.collegeId, department_id: v.departmentId ?? null,
    });
    if (error) throw error;
    const supabase = await createClient();
    const table = v.role === 'STUDENT' ? 'students' : 'alumni';
    const { error: e2 } = await supabase.from(table).upsert({ user_id: s.userId, college_id: v.collegeId, department_id: v.departmentId ?? null });
    if (e2) throw e2;
    return { next: '/onboarding/verify' };
  });
}

export async function submitVerification(input: unknown) {
  return safeAction(async () => {
    const s = await requireUser();
    const v = verificationSchema.parse(input);
    if (!v.idCardPath.startsWith(`${s.userId}/`)) throw userError('Invalid document upload.');
    const member = s.roles.find((r) => r.role === 'STUDENT' || r.role === 'ALUMNI');
    if (!member?.college_id) throw userError('Choose your role and college first.');
    const supabase = await createClient();
    const { error } = await supabase.from('verification_requests').insert({
      user_id: s.userId, college_id: member.college_id, id_card_path: v.idCardPath,
      submitted_data: { full_name: v.fullName, enrollment_no: v.enrollmentNo, admission_year: v.admissionYear, grad_year: v.gradYear, phone: v.phone, company: v.company, designation: v.designation, role: member.role },
    });
    if (error) throw error.code === '23505' ? userError('You already have a request under review.') : error;
    await supabase.from('users').update({ name: v.fullName, phone: v.phone }).eq('id', s.userId);
    const table = member.role === 'STUDENT' ? 'students' : 'alumni';
    const extra = member.role === 'STUDENT'
      ? { enrollment_no: v.enrollmentNo, admission_year: v.admissionYear, grad_year: v.gradYear }
      : { batch_year: v.gradYear, company: v.company, designation: v.designation };
    await supabase.from(table).update(extra).eq('user_id', s.userId);

    const { data: reviewers } = await createAdminClient().from('user_roles').select('user_id')
      .eq('college_id', member.college_id).in('role', ['FACULTY', 'COLLEGE_ADMIN']).eq('is_active', true);
    await Promise.all((reviewers ?? []).map((r: { user_id: string }) =>
      notify(r.user_id, 'verification.submitted', { title: 'New verification request', body: `${v.fullName} is waiting for review.`, url: '/faculty/verification-queue' })));
    revalidatePath('/onboarding/pending');
    return { next: '/onboarding/pending' };
  });
}
