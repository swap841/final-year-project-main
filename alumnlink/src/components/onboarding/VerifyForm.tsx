'use client';
/**
 * FILE: src/components/onboarding/VerifyForm.tsx
 * PURPOSE: 3-step verification form — (1) academic details, (2) ID card upload to private bucket, (3) review & submit.
 * TYPE: component
 * CALLED BY: app/onboarding/verify/page.tsx
 * CALLS: components/ui/file-upload (verification-docs bucket), lib/actions/onboarding → submitVerification, react-hook-form + zod
 * EXPORTS: VerifyForm
 * CONTROL FLOW: step1 validate → step2 upload → step3 submit → verification_requests insert → /onboarding/pending
 * SIZE: medium
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { submitVerification } from '@/lib/actions/onboarding';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { FileUpload } from '@/components/ui/file-upload';

const year = z.coerce.number().int().min(1950).max(2100);
const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  enrollmentNo: z.string().trim().min(1, 'Required').max(40),
  admissionYear: year, gradYear: year,
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
  company: z.string().max(120).optional(), designation: z.string().max(120).optional(),
});
// zod 4: z.coerce.number() has an `unknown` input type, so the form is typed by the schema INPUT
// (the strings the inputs hold) rather than by the parsed output.
type Values = z.input<typeof schema>;

export function VerifyForm({ userId, role, defaultName, correctionNote }: { userId: string; role: 'STUDENT' | 'ALUMNI'; defaultName: string; correctionNote?: string | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [idPath, setIdPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { register, trigger, getValues, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { fullName: defaultName } });
  const e = formState.errors;

  async function submit() {
    if (!idPath) return;
    setBusy(true);
    const v = getValues();
    const res = await submitVerification({
      fullName: v.fullName, enrollmentNo: v.enrollmentNo, admissionYear: Number(v.admissionYear), gradYear: Number(v.gradYear), phone: v.phone,
      ...(v.company ? { company: v.company } : {}), ...(v.designation ? { designation: v.designation } : {}), idCardPath: idPath,
    });
    setBusy(false);
    if (!res.ok) return toast(res.error, 'error');
    toast('Submitted for review', 'success');
    router.push(res.data.next);
  }

  return (
    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6" data-testid="verify-form">
      <ol className="mb-6 flex gap-2" aria-label="Progress">
        {['Details', 'ID card', 'Review'].map((l, i) => (
          <li key={l} className={`flex-1 border-t-4 pt-2 text-label-sm ${step > i ? 'border-secondary text-on-surface' : 'border-outline-variant text-outline'}`}>{l}</li>
        ))}
      </ol>
      {correctionNote && <p className="mb-4 rounded-lg bg-[#fff1c2] px-3 py-2 text-body-sm text-[#6b4f00]" data-testid="correction-note">Reviewer note: {correctionNote}</p>}
      {step === 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Full name (as on ID)" htmlFor="fullName" error={e.fullName?.message}><Input id="fullName" {...register('fullName')} data-testid="verify-fullname" /></Field></div>
          <Field label={role === 'STUDENT' ? 'Enrollment / roll no.' : 'Enrollment / roll no. (from your time)'} htmlFor="enrollmentNo" error={e.enrollmentNo?.message}><Input id="enrollmentNo" {...register('enrollmentNo')} data-testid="verify-enrollment" /></Field>
          <Field label="Mobile number" htmlFor="phone" error={e.phone?.message}><Input id="phone" inputMode="numeric" maxLength={10} {...register('phone')} data-testid="verify-phone" /></Field>
          <Field label="Admission year" htmlFor="admissionYear" error={e.admissionYear?.message}><Input id="admissionYear" type="number" {...register('admissionYear')} data-testid="verify-admission-year" /></Field>
          <Field label={role === 'STUDENT' ? 'Expected graduation year' : 'Graduation year'} htmlFor="gradYear" error={e.gradYear?.message}><Input id="gradYear" type="number" {...register('gradYear')} data-testid="verify-grad-year" /></Field>
          {role === 'ALUMNI' && (
            <>
              <Field label="Current company (optional)" htmlFor="company"><Input id="company" {...register('company')} data-testid="verify-company" /></Field>
              <Field label="Designation (optional)" htmlFor="designation"><Input id="designation" {...register('designation')} data-testid="verify-designation" /></Field>
            </>
          )}
          <div className="sm:col-span-2 flex justify-end"><Button onClick={async () => (await trigger()) && setStep(2)} data-testid="verify-next-1">Next</Button></div>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-4">
          <p className="text-body-md text-on-surface-variant">Upload your college ID card{role === 'ALUMNI' ? ' or degree certificate' : ''}. It is stored privately and only reviewers of your college can see it.</p>
          <FileUpload bucket="verification-docs" userId={userId} accept={['image/jpeg', 'image/png', 'image/webp', 'application/pdf']} maxMb={5} label="Choose JPG, PNG or PDF (image max 5 MB, PDF max 2 MB)" onUploaded={setIdPath} testId="verify-id-upload" />
          <div className="flex justify-between"><Button variant="ghost" onClick={() => setStep(1)}>Back</Button><Button disabled={!idPath} onClick={() => setStep(3)} data-testid="verify-next-2">Next</Button></div>
        </div>
      )}
      {step === 3 && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-body-md">
            {Object.entries(getValues()).filter(([, v]) => v).map(([k, v]) => (
              <div key={k}><dt className="text-label-sm text-on-surface-variant">{k.replace(/([A-Z])/g, ' $1')}</dt><dd className="text-on-surface">{String(v)}</dd></div>
            ))}
          </dl>
          <div className="flex justify-between"><Button variant="ghost" onClick={() => setStep(2)}>Back</Button><Button onClick={submit} loading={busy} data-testid="verify-submit">Submit for review</Button></div>
        </div>
      )}
    </div>
  );
}
