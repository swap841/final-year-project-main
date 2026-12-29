'use client';
/**
 * FILE: src/components/auth/MfaForm.tsx
 * PURPOSE: TOTP enrolment + verification for the signed-in user (Supabase Auth MFA: enroll → challenge → verify).
 * TYPE: component
 * CALLED BY: app/(app)/mfa/page.tsx
 * CALLS: lib/supabase/client → auth.mfa.enroll/challenge/verify, next/navigation → router
 * EXPORTS: MfaForm
 * CONTROL FLOW: no factor → "Set up" → enroll (QR + secret) → enter code → challenge + verify → aal2 → /dashboard
 *               factor exists, aal1 → enter code → challenge + verify → aal2 → /dashboard
 * SIZE: small
 */
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader } from '@/components/ui/card';

type Factor = { id: string; name: string };

export function MfaForm({ factors, aal }: { factors: Factor[]; aal: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enroll, setEnroll] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');

  async function startEnroll() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error: err } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AlumnLink' });
    setBusy(false);
    if (err || !data) {
      setError(err?.message ?? 'Could not start enrolment. Try again.');
      return;
    }
    setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const factorId = enroll?.factorId ?? factors[0]?.id;
    const clean = code.replace(/\s+/g, '');
    if (!factorId || clean.length < 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const challenge = await supabase.auth.mfa.challenge({ factorId });
    if (challenge.error) {
      setBusy(false);
      setError(challenge.error.message);
      return;
    }
    const verified = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code: clean });
    setBusy(false);
    if (verified.error) {
      setError('That code did not work. Check the time on your phone and try again.');
      return;
    }
    router.push('/dashboard');
    router.refresh();
  }

  if (aal === 'aal2' && !enroll) {
    return (
      <Card>
        <CardHeader title="Two-factor is active" description="This session has a verified second factor." />
        <p className="mt-2 text-body-md text-on-surface-variant" data-testid="mfa-active">You can continue to your dashboard.</p>
      </Card>
    );
  }

  if (!enroll && factors.length === 0) {
    return (
      <Card>
        <CardHeader title="Set up an authenticator app" description="Use Google Authenticator, Authy or any TOTP app." />
        <div className="mt-4">
          <Button onClick={startEnroll} loading={busy} data-testid="mfa-enroll-btn">Set up two-factor</Button>
        </div>
        {error && <p role="alert" className="mt-3 text-body-sm text-error">{error}</p>}
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title={enroll ? 'Scan the QR code' : 'Enter your code'}
        description={enroll ? 'Scan it with your authenticator app, then type the 6-digit code.' : `Use your authenticator app for ${factors[0]?.name ?? 'AlumnLink'}.`}
      />
      {enroll && (
        <div className="mt-4 space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="Authenticator QR code" width={200} height={200} className="rounded-lg border border-outline-variant bg-white p-2" data-testid="mfa-qr" />
          <p className="text-body-sm text-on-surface-variant">Cannot scan? Enter this key: <code className="break-all text-body-sm" data-testid="mfa-secret">{enroll.secret}</code></p>
        </div>
      )}
      <form className="mt-4 space-y-3" onSubmit={submit}>
        <label htmlFor="mfa-code" className="block text-label-md text-on-surface">6-digit code</label>
        <Input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" data-testid="mfa-code-input" />
        {error && <p role="alert" className="text-body-sm text-error">{error}</p>}
        <Button type="submit" loading={busy} data-testid="mfa-verify-btn">Verify</Button>
      </form>
    </Card>
  );
}
