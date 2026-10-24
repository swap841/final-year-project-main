'use client';
/**
 * FILE: src/components/onboarding/RoleSelectForm.tsx
 * PURPOSE: Pick Student/Alumni + college (+ optional department) — first onboarding step.
 * TYPE: component
 * CALLED BY: app/onboarding/role-select/page.tsx
 * CALLS: lib/actions/onboarding → chooseRole, react-hook-form + zod, hooks/useToast
 * EXPORTS: RoleSelectForm
 * CONTROL FLOW: choose → submit → chooseRole → router.push('/onboarding/verify')
 * SIZE: small
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { chooseRole } from '@/lib/actions/onboarding';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/input';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

const schema = z.object({ role: z.enum(['STUDENT', 'ALUMNI']), collegeId: z.string().uuid('Select your college'), departmentId: z.string().optional() });
type Values = z.infer<typeof schema>;
type College = { id: string; name: string; city: string | null; departments: { id: string; name: string }[] };

export function RoleSelectForm({ colleges, defaultRole = 'STUDENT' }: { colleges: College[]; defaultRole?: 'STUDENT' | 'ALUMNI' }) {
  const router = useRouter();
  const { toast } = useToast();
  const { register, handleSubmit, watch, setValue, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { role: defaultRole, collegeId: '' } });
  const role = watch('role');
  const college = colleges.find((c) => c.id === watch('collegeId'));

  async function onSubmit(v: Values) {
    const res = await chooseRole({ role: v.role, collegeId: v.collegeId, ...(v.departmentId ? { departmentId: v.departmentId } : {}) });
    if (!res.ok) return toast(res.error, 'error');
    router.push(res.data.next);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" data-testid="role-select-form">
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="I am a">
        {(['STUDENT', 'ALUMNI'] as const).map((r) => (
          <button type="button" key={r} role="radio" aria-checked={role === r} onClick={() => setValue('role', r)} data-testid={`role-option-${r.toLowerCase()}`}
            className={cn('rounded-xl border p-5 text-left transition-colors', role === r ? 'border-secondary bg-secondary-container/30' : 'border-outline-variant bg-surface-container-lowest')}>
            <Icon name={r === 'STUDENT' ? 'school' : 'workspace_premium'} className="text-[28px] text-primary" />
            <p className="mt-3 text-headline-sm">{r === 'STUDENT' ? 'Current student' : 'Alumni'}</p>
            <p className="text-body-sm text-on-surface-variant">{r === 'STUDENT' ? 'Currently enrolled' : 'Graduated from the college'}</p>
          </button>
        ))}
      </div>
      <Field label="College" htmlFor="collegeId" error={formState.errors.collegeId?.message}>
        <Select id="collegeId" {...register('collegeId')} data-testid="college-select">
          <option value="">Select your college</option>
          {colleges.map((c) => <option key={c.id} value={c.id}>{c.name}{c.city ? ` — ${c.city}` : ''}</option>)}
        </Select>
      </Field>
      {college && college.departments.length > 0 && (
        <Field label="Department (optional)" htmlFor="departmentId">
          <Select id="departmentId" {...register('departmentId')} data-testid="department-select">
            <option value="">Not sure / other</option>
            {college.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Field>
      )}
      <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting} data-testid="role-select-submit">Continue</Button>
    </form>
  );
}
