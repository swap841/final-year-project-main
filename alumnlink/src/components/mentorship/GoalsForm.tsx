'use client';
/**
 * FILE: src/components/mentorship/GoalsForm.tsx
 * PURPOSE: Student's mentoring goals (comma tags) used to rank mentors; shows the branch that is matched too.
 * TYPE: component
 * CALLED BY: app/(app)/mentorship/page.tsx (tab=find)
 * CALLS: lib/actions/mentorship → saveGoals, hooks/useToast
 * EXPORTS: GoalsForm
 * CONTROL FLOW: edit goals → save (students.goals, RLS own row) → router.refresh → page re-ranks via mentor_matches
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveGoals } from '@/lib/actions/mentorship';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Icon } from '@/components/ui/icon';

export function GoalsForm({ goals, branch }: { goals: string[]; branch: string | null }) {
  const { toast } = useToast();
  const router = useRouter();
  const [value, setValue] = useState(goals.join(', '));
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const r = await saveGoals({ goals: value });
    toast(r.ok ? 'Goals saved — mentors re-ranked' : r.error, r.ok ? 'success' : 'error');
    if (r.ok) router.refresh();
  });
  return (
    <Card className="mb-5 p-5" data-testid="mentor-goals-card">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Icon name="target" className="text-secondary" />
        <h2 className="text-headline-sm">Your goals</h2>
        {branch && <span className="text-body-sm text-on-surface-variant" data-testid="mentor-goals-branch">· Branch: {branch}</span>}
      </div>
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label htmlFor="mentor-goals" className="sr-only">Your goals</label>
        <Input id="mentor-goals" value={value} maxLength={500} onChange={(e) => setValue(e.target.value)} placeholder="e.g. Data science, GATE prep, Higher studies abroad, Product management" className="flex-1" data-testid="mentor-goals-input" />
        <Button type="submit" loading={pending} data-testid="mentor-goals-save">Save goals</Button>
      </form>
      <p className="mt-2 text-caption text-outline">Mentors from your branch and with matching focus areas show first.</p>
    </Card>
  );
}
