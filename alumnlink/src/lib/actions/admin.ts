'use server';
/**
 * FILE: src/lib/actions/admin.ts
 * PURPOSE: Admin CRUD — universities/colleges, departments, staff role deactivation, payment gateway config.
 * TYPE: server-action
 * CALLED BY: components/admin/InstitutionForm.tsx, DepartmentForm.tsx, DeleteButton.tsx, StaffToggle.tsx, GatewayForm.tsx
 * CALLS: lib/permissions → requireRole, lib/validators, lib/supabase/server (RLS-enforced writes), lib/supabase/admin (user_roles), lib/audit
 * EXPORTS: createInstitution, deleteInstitution, createDepartment, deleteDepartment, setRoleActive, saveGateway
 * CONTROL FLOW: validate → requireRole (scope) → write under RLS → audit → revalidatePath
 * SIZE: medium
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { safeAction, userError } from '@/lib/action';
import { requireRole } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { departmentSchema, gatewayConfigSchema, institutionSchema, text, uuid } from '@/lib/validators';
import { audit } from '@/lib/audit';

export async function createInstitution(input: unknown) {
  return safeAction(async () => {
    const v = institutionSchema.parse(input);
    const s = v.parentId ? await requireRole(['UNIV_ADMIN']) : await requireRole(['SUPER_ADMIN']);
    if (v.parentId && !s.roleNames.includes('SUPER_ADMIN') && !s.roles.some((r) => r.role === 'UNIV_ADMIN' && r.institution_id === v.parentId)) throw userError('Not your university.');
    const supabase = await createClient();
    const { data, error } = await supabase.from('institutions')
      .insert({ name: v.name, city: v.city, state: v.state, type: v.parentId ? 'COLLEGE' : 'UNIVERSITY', parent_institution_id: v.parentId ?? null }).select('id').single();
    if (error) throw error;
    await audit(s.userId, 'institution.created', 'institutions', data.id, { name: v.name });
    revalidatePath(v.parentId ? '/university-admin/colleges' : '/super-admin/universities');
    revalidatePath('/super-admin/colleges');
    return data.id as string;
  });
}

export async function updateInstitution(input: unknown) {
  return safeAction(async () => {
    const v = z
      .object({
        id: uuid,
        name: text(2, 160),
        city: z.string().optional(),
        state: z.string().optional(),
        logo_url: z.string().url().optional().nullable(),
      })
      .strict()
      .parse(input);
    const s = await requireRole(['SUPER_ADMIN']);
    const supabase = await createClient();
    const patch: Record<string, unknown> = { name: v.name };
    if (v.city !== undefined) patch.city = v.city;
    if (v.state !== undefined) patch.state = v.state;
    if (v.logo_url !== undefined) patch.logo_url = v.logo_url;
    const { error } = await supabase.from('institutions').update(patch).eq('id', v.id);
    if (error) throw error;
    await audit(s.userId, 'institution.updated', 'institutions', v.id, { name: v.name });
    revalidatePath('/super-admin/universities');
    return true;
  });
}

export async function deleteInstitution(id: unknown) {
  return safeAction(async () => {
    const instId = uuid.parse(id);
    const s = await requireRole(['SUPER_ADMIN', 'UNIV_ADMIN']);
    const supabase = await createClient();
    const { data, error } = await supabase.from('institutions').delete().eq('id', instId).select('id');
    if (error) throw error;
    if (!data?.length) throw userError('Not allowed or already deleted.');
    await audit(s.userId, 'institution.deleted', 'institutions', instId);
    revalidatePath('/super-admin/universities');
    revalidatePath('/university-admin/colleges');
    return true;
  });
}

export async function createDepartment(input: unknown) {
  return safeAction(async () => {
    const v = departmentSchema.parse(input);
    await requireRole(['COLLEGE_ADMIN'], { collegeId: v.collegeId });
    const supabase = await createClient();
    const { error } = await supabase.from('departments').insert({ college_id: v.collegeId, name: v.name });
    if (error) throw error.code === '23505' ? userError('A department with this name exists.') : error;
    revalidatePath('/college-admin/departments');
    return true;
  });
}

export async function deleteDepartment(id: unknown) {
  return safeAction(async () => {
    const deptId = uuid.parse(id);
    await requireRole(['COLLEGE_ADMIN']);
    const supabase = await createClient();
    const { data, error } = await supabase.from('departments').delete().eq('id', deptId).select('id');
    if (error) throw error;
    if (!data?.length) throw userError('Not allowed.');
    revalidatePath('/college-admin/departments');
    return true;
  });
}

export async function setRoleActive(roleId: unknown, active: boolean) {
  return safeAction(async () => {
    const id = uuid.parse(roleId);
    const db = createAdminClient();
    const { data: row } = await db.from('user_roles').select('id, user_id, role, college_id').eq('id', id).maybeSingle();
    if (!row || !['FACULTY', 'TPO', 'STUDENT', 'ALUMNI', 'SUPER_ADMIN', 'UNIV_ADMIN', 'COLLEGE_ADMIN'].includes(row.role)) throw userError('Only roles can be changed here.');
    const s = await requireRole(['COLLEGE_ADMIN', 'UNIV_ADMIN', 'SUPER_ADMIN']);
    if (!s.roleNames.includes('SUPER_ADMIN')) {
      // Platform/university admin roles have college_id = null, so requireRole's college check cannot scope them.
      // Without this guard any College Admin could deactivate a University Admin or another Super Admin.
      if (row.role === 'SUPER_ADMIN' || row.role === 'UNIV_ADMIN') throw userError('Only a Super Admin can change administrator roles.');
      if (!row.college_id) throw userError('Not allowed.');
      await requireRole(['COLLEGE_ADMIN'], { collegeId: row.college_id });
    }
    if (row.user_id === s.userId && !s.roleNames.includes('SUPER_ADMIN')) throw userError('You cannot change your own role.');
    // Never deactivate the last active Super Admin.
    if (row.role === 'SUPER_ADMIN' && !active) {
        const { count } = await db.from('user_roles').select('*', { head: true, count: 'exact' })
          .eq('role', 'SUPER_ADMIN').eq('is_active', true);
        if ((count ?? 0) <= 1) throw userError('At least one Super Admin must remain active.');
    }
    const { error } = await db.from('user_roles').update({ is_active: active }).eq('id', id);
    if (error) throw error;
    await audit(s.userId, active ? 'role.activated' : 'role.deactivated', 'user_roles', id, { role: row.role });
    revalidatePath('/college-admin/staff');
    return true;
  });
}

export async function saveGateway(input: unknown) {
  return safeAction(async () => {
    const v = gatewayConfigSchema.parse(input);
    const s = v.collegeId ? await requireRole(['COLLEGE_ADMIN'], { collegeId: v.collegeId }) : await requireRole(['SUPER_ADMIN']);
    if (v.provider === 'MANUAL_UPI' && v.isEnabled && !v.vpa) throw userError('Enter a UPI ID to enable manual UPI.');
    const supabase = await createClient();
    let q = supabase.from('payment_gateways').select('id').eq('provider', v.provider);
    q = v.collegeId ? q.eq('college_id', v.collegeId) : q.is('college_id', null);
    const { data: existing } = await q.maybeSingle();
    const row = { college_id: v.collegeId ?? null, provider: v.provider, is_enabled: v.isEnabled, display_name: v.displayName, config: v.vpa ? { vpa: v.vpa, payee_name: v.payeeName } : {} };
    const { error } = existing ? await supabase.from('payment_gateways').update(row).eq('id', existing.id) : await supabase.from('payment_gateways').insert(row);
    if (error) throw error;
    await audit(s.userId, 'gateway.updated', 'payment_gateways', existing?.id ?? null, { provider: v.provider, enabled: v.isEnabled, college_id: v.collegeId ?? null });
    revalidatePath('/super-admin/gateways');
    revalidatePath('/college-admin/donations');
    return true;
  });
}