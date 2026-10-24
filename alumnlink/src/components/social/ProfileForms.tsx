'use client';
/**
 * FILE: src/components/social/ProfileForms.tsx
 * PURPOSE: ProfileForm (name, headline, bio, phone, avatar, alumni work/skills) and PrivacyForm (per-field visibility).
 * TYPE: component
 * CALLED BY: app/(app)/profile/edit/page.tsx, app/(app)/settings/account/page.tsx
 * CALLS: lib/actions/social → updateProfile/setPrivacy, components/ui/file-upload (avatars bucket), react-hook-form
 * EXPORTS: ProfileForm, PrivacyForm
 * CONTROL FLOW: submit → server re-validates (profileSchema) → users/alumni update under RLS → toast
 * SIZE: medium
 */
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { setPrivacy, updateProfile } from '@/lib/actions/social';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { FileUpload } from '@/components/ui/file-upload';
import { PRIVACY_FIELDS, PRIVACY_LEVELS } from '@/lib/constants';

export type ProfileValues = { name: string; headline: string; bio: string; phone: string; company: string; designation: string; location: string; skills: string };

export function ProfileForm({ userId, initial, isAlumni }: { userId: string; initial: ProfileValues; isAlumni: boolean }) {
  const { toast } = useToast();
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<ProfileValues>({ defaultValues: initial });
  return (
    <form className="grid gap-4 md:grid-cols-2" data-testid="profile-form" onSubmit={handleSubmit(async (v) => {
      const payload = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== '' || k === 'phone'));
      const r = await updateProfile({ ...payload, ...(isAlumni ? {} : { company: undefined, designation: undefined, location: undefined, skills: undefined }), ...(photoPath ? { photoPath } : {}) });
      toast(r.ok ? 'Profile saved' : r.error, r.ok ? 'success' : 'error');
    })}>
      <div className="md:col-span-2"><FileUpload bucket="avatars" userId={userId} accept={['image/jpeg', 'image/png', 'image/webp']} maxMb={5} label="Change profile photo (JPG/PNG/WebP, max 5 MB)" onUploaded={setPhotoPath} testId="avatar-upload" /></div>
      <Field label="Full name" htmlFor="p-name"><Input id="p-name" required minLength={2} {...register('name')} data-testid="profile-name-input" /></Field>
      <Field label="Mobile number" htmlFor="p-phone"><Input id="p-phone" inputMode="numeric" maxLength={10} {...register('phone')} data-testid="profile-phone-input" /></Field>
      <div className="md:col-span-2"><Field label="Headline" htmlFor="p-head"><Input id="p-head" maxLength={160} placeholder="SDE II at Flipkart · NIT Trichy '19" {...register('headline')} data-testid="profile-headline-input" /></Field></div>
      <div className="md:col-span-2"><Field label="About" htmlFor="p-bio"><Textarea id="p-bio" maxLength={1500} {...register('bio')} data-testid="profile-bio-input" /></Field></div>
      {isAlumni && (
        <>
          <Field label="Company" htmlFor="p-co"><Input id="p-co" {...register('company')} data-testid="profile-company-input" /></Field>
          <Field label="Designation" htmlFor="p-des"><Input id="p-des" {...register('designation')} /></Field>
          <Field label="Location" htmlFor="p-loc"><Input id="p-loc" {...register('location')} /></Field>
          <Field label="Skills (comma separated)" htmlFor="p-sk"><Input id="p-sk" {...register('skills')} data-testid="profile-skills-input" /></Field>
        </>
      )}
      <div className="md:col-span-2"><Button type="submit" loading={formState.isSubmitting} data-testid="profile-save-btn">Save profile</Button></div>
    </form>
  );
}

export function PrivacyForm({ initial }: { initial: Record<string, string> }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3" data-testid="privacy-form">
      {PRIVACY_FIELDS.map((f) => (
        <div key={f} className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor={`pv-${f}`} className="text-label-md capitalize">Who can see my {f}</label>
          <Select id={`pv-${f}`} className="w-52" disabled={pending} defaultValue={initial[f] ?? (f === 'phone' ? 'CONNECTIONS' : 'VERIFIED_USERS')} data-testid={`privacy-${f}-select`}
            onChange={(e) => {
              const visibility = e.target.value;
              start(async () => {
                const r = await setPrivacy({ field: f, visibility });
                toast(r.ok ? 'Privacy updated' : r.error, r.ok ? 'success' : 'error');
              });
            }}>
            {PRIVACY_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </Select>
        </div>
      ))}
    </div>
  );
}
