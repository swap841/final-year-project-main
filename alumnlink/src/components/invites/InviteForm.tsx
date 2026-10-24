'use client';
/**
 * FILE: src/components/invites/InviteForm.tsx
 * PURPOSE: Add staff by email for a role + scope the caller manages. Existing accounts get the role at once; new ones on first Google sign-in (link/email too).
 * TYPE: component
 * CALLED BY: app/(app)/super-admin/invite, university-admin/invite, college-admin/invite pages
 * CALLS: POST /api/invites/create, react-hook-form + zod, hooks/useToast, next/navigation → router.refresh
 * EXPORTS: InviteForm
 * CONTROL FLOW: submit → API → toast (emailed or copy link) → refresh invite list
 * SIZE: small
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { useToast } from '@/hooks/useToast';
import { ROLE_LABELS } from '@/lib/constants';

type Role = 'UNIV_ADMIN' | 'COLLEGE_ADMIN' | 'FACULTY' | 'TPO' | 'STUDENT' | 'ALUMNI';
type Opt = { id: string; name: string };
const schema = z.object({ email: z.string().email('Enter a valid email'), role: z.enum(['UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI']), scopeId: z.string().uuid('Select one'), departmentId: z.string().optional() });
type Values = z.infer<typeof schema>;

export function InviteForm({ roles, scopes, scopeLabel, departments = [], colleges }: { roles: Role[]; scopes: Opt[]; scopeLabel: string; departments?: (Opt & { collegeId: string })[]; colleges?: Opt[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [link, setLink] = useState<string | null>(null);
  const { register, handleSubmit, watch, reset, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { role: roles[0], scopeId: scopes.length === 1 ? scopes[0].id : '' } });
  const role = watch('role');
  const scopeId = watch('scopeId');
  const options = colleges && role !== 'UNIV_ADMIN' ? colleges : scopes;
  const label = colleges ? (role === 'UNIV_ADMIN' ? 'University' : 'College') : scopeLabel;

  async function onSubmit(v: Values) {
    const body = v.role === 'UNIV_ADMIN' ? { email: v.email, role: v.role, institutionId: v.scopeId }
      : { email: v.email, role: v.role, collegeId: v.scopeId, ...(v.role === 'FACULTY' && v.departmentId ? { departmentId: v.departmentId } : {}) };
    const res = await fetch('/api/invites/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = (await res.json()) as { error?: string; link?: string; emailed?: boolean; attached?: boolean };
    if (!res.ok) return toast(data.error ?? 'Could not create invite', 'error');
    toast(data.attached ? `${v.email} already has an account — role added, they can use it now` : data.emailed ? `Added. Invite emailed to ${v.email}` : `Added. ${v.email} gets the role on first Google sign-in (or share the link below)`, 'success');
    setLink(data.attached ? null : data.link ?? null);
    reset({ role: v.role, scopeId: v.scopeId, email: '' });
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2" data-testid="invite-form">
      <Field label="Email" htmlFor="inv-email" error={formState.errors.email?.message}><Input id="inv-email" type="email" {...register('email')} data-testid="invite-email-input" /></Field>
      <Field label="Role" htmlFor="inv-role"><Select id="inv-role" {...register('role')} data-testid="invite-role-select">{roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</Select></Field>
      <Field label={label} htmlFor="inv-scope" error={formState.errors.scopeId?.message}>
        <Select id="inv-scope" {...register('scopeId')} data-testid="invite-scope-select"><option value="">Select</option>{options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
      </Field>
      {role === 'FACULTY' && (
        <Field label="Department" htmlFor="inv-dept">
          <Select id="inv-dept" {...register('departmentId')} data-testid="invite-department-select"><option value="">Select</option>{departments.filter((d) => d.collegeId === scopeId).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
        </Field>
      )}
      <div className="md:col-span-2 flex flex-wrap items-center gap-3">
        <Button type="submit" loading={formState.isSubmitting} data-testid="invite-submit-btn">Add staff</Button>
        {link && <button type="button" className="truncate text-body-sm text-secondary underline" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copied', 'success'))} data-testid="invite-copy-link">Copy invite link</button>}
      </div>
    </form>
  );
}
