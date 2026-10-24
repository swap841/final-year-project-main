'use client';
/**
 * FILE: src/components/mentorship/MentorProfileForm.tsx
 * PURPOSE: Alumni mentor profile — open to mentoring toggle, focus areas, short bio, mentee limit.
 * TYPE: component
 * CALLED BY: app/(app)/mentorship/page.tsx (tab=profile)
 * CALLS: lib/actions/mentorship → saveMentorProfile, hooks/useToast
 * EXPORTS: MentorProfileForm
 * CONTROL FLOW: edit → submit → saveMentorProfile (upsert, RLS own row + ALUMNI) → toast → refresh
 * SIZE: small
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveMentorProfile } from '@/lib/actions/mentorship';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/input';

type Initial = { available: boolean; areas: string[] | null; bio: string | null; max_mentees: number } | null;

export function MentorProfileForm({ initial }: { initial: Initial }) {
  const { toast } = useToast();
  const router = useRouter();
  const [available, setAvailable] = useState(initial?.available ?? false);
  const [areas, setAreas] = useState((initial?.areas ?? []).join(', '));
  const [bio, setBio] = useState(initial?.bio ?? '');
  const [maxMentees, setMax] = useState(String(initial?.max_mentees ?? 5));
  const [pending, start] = useTransition();
  const submit = () => start(async () => {
    const r = await saveMentorProfile({ available, areas, bio, maxMentees });
    toast(r.ok ? 'Mentor profile saved' : r.error, r.ok ? 'success' : 'error');
    if (r.ok) router.refresh();
  });
  return (
    <Card className="max-w-2xl p-6">
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submit(); }} data-testid="mentor-profile-form">
        <label className="flex items-center gap-3 text-body-md">
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="h-5 w-5 accent-[var(--color-secondary,#006a60)]" data-testid="mentor-available-toggle" />
          I&apos;m open to mentoring students
        </label>
        <Field label="Focus areas" htmlFor="mentor-areas" hint="Comma separated, e.g. Product management, GATE prep, Higher studies abroad">
          <Input id="mentor-areas" value={areas} maxLength={500} onChange={(e) => setAreas(e.target.value)} data-testid="mentor-areas-input" />
        </Field>
        <Field label="How you can help" htmlFor="mentor-bio">
          <Textarea id="mentor-bio" rows={4} maxLength={1000} value={bio} onChange={(e) => setBio(e.target.value)} data-testid="mentor-bio-input" />
        </Field>
        <Field label="Maximum mentees at a time" htmlFor="mentor-max">
          <Input id="mentor-max" type="number" min={1} max={50} value={maxMentees} onChange={(e) => setMax(e.target.value)} className="w-28" data-testid="mentor-max-input" />
        </Field>
        <Button type="submit" loading={pending} data-testid="mentor-profile-save">Save</Button>
      </form>
    </Card>
  );
}
