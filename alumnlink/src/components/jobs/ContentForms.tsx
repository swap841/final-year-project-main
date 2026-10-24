'use client';
/**
 * FILE: src/components/jobs/ContentForms.tsx
 * PURPOSE: JobForm (alumni/TPO) and EventForm (faculty/TPO/college admin) + RegisterButton + CloseJobButton.
 * TYPE: component
 * CALLED BY: app/(app)/jobs/new, app/(app)/events/new, app/(public)/events/[id], app/(app)/jobs/mine
 * CALLS: lib/actions/content (createJob, createEvent, toggleRegistration, closeJob), react-hook-form, hooks/useToast
 * EXPORTS: JobForm, EventForm, RegisterButton, CloseJobButton
 * CONTROL FLOW: submit → server action (trigger forces PENDING) → toast → redirect
 * SIZE: medium
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { closeJob, createEvent, createJob, toggleRegistration } from '@/lib/actions/content';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';

type Opt = { id: string; name: string };
type JobValues = { collegeId: string; title: string; company: string; description: string; location: string; salaryRange: string; applyUrl: string };

export function JobForm({ colleges }: { colleges: Opt[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const { register, handleSubmit, formState } = useForm<JobValues>({ defaultValues: { collegeId: colleges[0]?.id } });
  return (
    <form className="grid gap-4 md:grid-cols-2" data-testid="job-form" onSubmit={handleSubmit(async (v) => {
      const r = await createJob({ ...v, location: v.location || undefined, salaryRange: v.salaryRange || undefined, applyUrl: v.applyUrl || undefined });
      if (!r.ok) return toast(r.error, 'error');
      toast('Submitted for approval', 'success');
      router.push('/jobs/mine');
    })}>
      {colleges.length > 1 && <Field label="Share with college" htmlFor="j-college"><Select id="j-college" {...register('collegeId')}>{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
      <Field label="Job title" htmlFor="j-title"><Input id="j-title" required minLength={3} maxLength={140} {...register('title')} data-testid="job-title-input" /></Field>
      <Field label="Company" htmlFor="j-company"><Input id="j-company" required minLength={2} maxLength={140} {...register('company')} data-testid="job-company-input" /></Field>
      <Field label="Location" htmlFor="j-loc"><Input id="j-loc" placeholder="Bengaluru / Remote" {...register('location')} data-testid="job-location-input" /></Field>
      <Field label="Salary range (optional)" htmlFor="j-sal"><Input id="j-sal" placeholder="₹8–12 LPA" {...register('salaryRange')} /></Field>
      <Field label="Apply link (optional)" htmlFor="j-url"><Input id="j-url" type="url" placeholder="https://" {...register('applyUrl')} data-testid="job-url-input" /></Field>
      <div className="md:col-span-2"><Field label="Description" htmlFor="j-desc"><Textarea id="j-desc" required minLength={20} maxLength={5000} rows={8} {...register('description')} data-testid="job-description-input" /></Field></div>
      <div className="md:col-span-2"><Button type="submit" loading={formState.isSubmitting} data-testid="job-submit-btn">Submit for approval</Button></div>
    </form>
  );
}

type EventValues = { collegeId: string; title: string; description: string; location: string; startsAt: string; endsAt: string; visibility: 'PUBLIC' | 'COLLEGE' };
const toIso = (local: string) => (local ? new Date(local).toISOString() : undefined);

export function EventForm({ colleges }: { colleges: Opt[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const { register, handleSubmit, formState } = useForm<EventValues>({ defaultValues: { collegeId: colleges[0]?.id, visibility: 'PUBLIC' } });
  return (
    <form className="grid gap-4 md:grid-cols-2" data-testid="event-form" onSubmit={handleSubmit(async (v) => {
      const r = await createEvent({ collegeId: v.collegeId, title: v.title, description: v.description, location: v.location || undefined, startsAt: toIso(v.startsAt), endsAt: toIso(v.endsAt), visibility: v.visibility });
      if (!r.ok) return toast(r.error, 'error');
      toast('Event submitted', 'success');
      router.push(`/events/${r.data}`);
    })}>
      {colleges.length > 1 && <Field label="College" htmlFor="e-college"><Select id="e-college" {...register('collegeId')}>{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
      <Field label="Title" htmlFor="e-title"><Input id="e-title" required minLength={3} {...register('title')} data-testid="event-title-input" /></Field>
      <Field label="Venue / link" htmlFor="e-loc"><Input id="e-loc" {...register('location')} data-testid="event-location-input" /></Field>
      <Field label="Starts (IST)" htmlFor="e-start"><Input id="e-start" type="datetime-local" required {...register('startsAt')} data-testid="event-start-input" /></Field>
      <Field label="Ends (optional)" htmlFor="e-end"><Input id="e-end" type="datetime-local" {...register('endsAt')} /></Field>
      <Field label="Who can see it" htmlFor="e-vis"><Select id="e-vis" {...register('visibility')} data-testid="event-visibility-select"><option value="PUBLIC">Everyone</option><option value="COLLEGE">Only my college</option></Select></Field>
      <div className="md:col-span-2"><Field label="Description" htmlFor="e-desc"><Textarea id="e-desc" required minLength={10} rows={6} {...register('description')} data-testid="event-description-input" /></Field></div>
      <div className="md:col-span-2"><Button type="submit" loading={formState.isSubmitting} data-testid="event-submit-btn">Create event</Button></div>
    </form>
  );
}

export function RegisterButton({ eventId, registered }: { eventId: string; registered: boolean }) {
  const { toast } = useToast();
  const router = useRouter();
  const [state, setState] = useState(registered);
  const [pending, start] = useTransition();
  return (
    <Button variant={state ? 'outline' : 'secondary'} loading={pending} data-testid="event-register-btn" onClick={() => start(async () => {
      const r = await toggleRegistration(eventId);
      if (!r.ok) return toast(r.error, 'error');
      setState(r.data);
      toast(r.data ? 'You are registered' : 'Registration cancelled', 'success');
      router.refresh();
    })}>{state ? 'Cancel registration' : 'Register'}</Button>
  );
}

export function CloseJobButton({ jobId }: { jobId: string }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  return <Button size="sm" variant="ghost" loading={pending} data-testid={`close-job-${jobId}`} onClick={() => start(async () => {
    const r = await closeJob(jobId);
    toast(r.ok ? 'Job closed' : r.error, r.ok ? 'success' : 'error');
  })}>Close</Button>;
}
