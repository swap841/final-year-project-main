'use client';
/**
 * FILE: src/components/admin/AdminForms.tsx
 * PURPOSE: Client forms/buttons for admin CRUD — InstitutionForm, DepartmentForm, DeleteButton, StaffToggle, GatewayForm.
 * TYPE: component
 * CALLED BY: super-admin/universities, super-admin/colleges, super-admin/gateways, university-admin/colleges, college-admin/departments, college-admin/staff, college-admin/donations
 * CALLS: lib/actions/admin (createInstitution, deleteInstitution, createDepartment, deleteDepartment, setRoleActive, saveGateway), components/ui/modal → ConfirmDialog
 * EXPORTS: InstitutionForm, DepartmentForm, DeleteButton, StaffToggle, GatewayForm
 * CONTROL FLOW: submit → server action → toast → reset (pages revalidate server-side)
 * SIZE: medium
 */
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { createDepartment, createInstitution, deleteDepartment, deleteInstitution, saveGateway, setRoleActive, updateInstitution } from '@/lib/actions/admin';
import { deleteUser } from '@/lib/actions/user-management';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/modal';
import type { ActionResult } from '@/types';

function useResult() {
  const { toast } = useToast();
  return (r: ActionResult, ok: string) => (r.ok ? toast(ok, 'success') : toast(r.error, 'error'));
}

export function InstitutionForm({
  parentId,
  kind,
  parents,
  initial,
}: {
  parentId?: string;
  kind: 'University' | 'College';
  parents?: { id: string; name: string }[];
  initial?: { id: string; name: string; city: string | null; state: string | null };
}) {
  const done = useResult();
  const [editId, setEditId] = useState<string | null>(initial?.id ?? null);
  const isEdit = editId != null;
  const { register, handleSubmit, reset, formState } = useForm<{
    name: string;
    city: string;
    state: string;
    parent: string;
  }>({
    defaultValues: {
      name: isEdit ? initial?.name ?? '' : '',
      city: isEdit ? (initial?.city ?? '') : '',
      state: isEdit ? (initial?.state ?? '') : '',
      parent: '',
    },
  });
  return (
    <form className="grid gap-3 md:grid-cols-4 md:items-end" data-testid="institution-form" onSubmit={handleSubmit(async (v) => {
      const parent = parentId ?? (v.parent || undefined);
      if (isEdit && editId) {
        const r = await updateInstitution({ id: editId, name: v.name, city: v.city || null, state: v.state || null });
        done(r, 'University updated');
        if (r.ok) { setEditId(null); reset(); }
      } else {
        const r = await createInstitution({ name: v.name, city: v.city, state: v.state, ...(parent ? { parentId: parent } : {}) });
        done(r, `${kind} added`);
        if (r.ok) reset();
      }
    })}>
      {parents && (
        <Field label="University" htmlFor="inst-parent"><Select id="inst-parent" required {...register('parent')} data-testid="institution-parent-select"><option value="">Select</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      )}
      <Field label={isEdit ? 'University name' : `${kind} name`} htmlFor="inst-name"><Input id="inst-name" required minLength={2} {...register('name')} data-testid="institution-name-input" /></Field>
      <Field label="City" htmlFor="inst-city"><Input id="inst-city" {...register('city')} data-testid="institution-city-input" /></Field>
      <Field label="State" htmlFor="inst-state"><Input id="inst-state" {...register('state')} data-testid="institution-state-input" /></Field>
      <Button type="submit" loading={formState.isSubmitting} data-testid="institution-submit-btn">{isEdit ? 'Update university' : `Add ${kind.toLowerCase()}`}</Button>
      {isEdit && (
        <Button type="button" variant="ghost" size="sm" onClick={() => { setEditId(null); reset(); }} data-testid="institution-cancel-edit">Cancel</Button>
      )}
    </form>
  );
}

export function DepartmentForm({ collegeId }: { collegeId: string }) {
  const done = useResult();
  const { register, handleSubmit, reset, formState } = useForm<{ name: string }>();
  return (
    <form className="flex flex-wrap items-end gap-3" data-testid="department-form" onSubmit={handleSubmit(async (v) => {
      const r = await createDepartment({ collegeId, name: v.name });
      done(r, 'Department added');
      if (r.ok) reset();
    })}>
      <div className="min-w-[240px] flex-1"><Field label="Department name" htmlFor="dept-name"><Input id="dept-name" required minLength={2} {...register('name')} data-testid="department-name-input" /></Field></div>
      <Button type="submit" loading={formState.isSubmitting} data-testid="department-submit-btn">Add department</Button>
    </form>
  );
}

export function DeleteButton({ id, kind, label }: { id: string; kind: 'institution' | 'department' | 'user'; label: string }) {
  const done = useResult();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="ghost" className="text-error" onClick={() => setOpen(true)} data-testid={`delete-${kind}-${id}`}>Delete</Button>
      <ConfirmDialog open={open} danger loading={pending} title={`Delete ${label}?`} message="This also removes everything linked to it. This cannot be undone." confirmLabel="Delete"
        onClose={() => setOpen(false)} onConfirm={() => start(async () => {
          const r = kind === 'institution' ? await deleteInstitution(id) : kind === 'department' ? await deleteDepartment(id) : await deleteUser({ userId: id });
          done(r, 'Deleted');
          setOpen(false);
        })} />
    </>
  );
}

export function StaffToggle({ roleId, active }: { roleId: string; active: boolean }) {
  const done = useResult();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant={active ? 'outline' : 'secondary'} loading={pending} data-testid={`staff-toggle-${roleId}`}
      onClick={() => start(async () => done(await setRoleActive(roleId, !active), active ? 'Access removed' : 'Access restored'))}>
      {active ? 'Deactivate' : 'Reactivate'}
    </Button>
  );
}

type GatewayValues = { isEnabled: boolean; displayName: string; vpa: string; payeeName: string };

export function GatewayForm({ provider, collegeId, initial, title }: { provider: 'RAZORPAY' | 'MANUAL_UPI'; collegeId?: string; initial: GatewayValues; title: string }) {
  const done = useResult();
  const { register, handleSubmit, formState } = useForm<GatewayValues>({ defaultValues: initial });
  return (
    <form className="space-y-3" data-testid={`gateway-form-${provider.toLowerCase()}`} onSubmit={handleSubmit(async (v) => {
      done(await saveGateway({ provider, isEnabled: v.isEnabled, displayName: v.displayName, ...(collegeId ? { collegeId } : {}), ...(provider === 'MANUAL_UPI' ? { vpa: v.vpa, payeeName: v.payeeName } : {}) }), 'Saved');
    })}>
      <label className="flex items-center gap-2 text-label-md"><input type="checkbox" {...register('isEnabled')} className="h-4 w-4 accent-[#006b5f]" data-testid={`gateway-enabled-${provider.toLowerCase()}`} />Enable {title}</label>
      <Field label="Display name" htmlFor={`gw-name-${provider}`}><Input id={`gw-name-${provider}`} {...register('displayName')} /></Field>
      {provider === 'MANUAL_UPI' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="UPI ID (VPA)" htmlFor="gw-vpa" hint="e.g. alumnifund@sbi"><Input id="gw-vpa" {...register('vpa')} data-testid="gateway-vpa-input" /></Field>
          <Field label="Payee name" htmlFor="gw-payee"><Input id="gw-payee" {...register('payeeName')} /></Field>
        </div>
      )}
      <Button type="submit" loading={formState.isSubmitting} data-testid={`gateway-save-${provider.toLowerCase()}`}>Save</Button>
    </form>
  );
}