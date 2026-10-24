'use client';
/**
 * FILE: src/components/donations/DonateForm.tsx
 * PURPOSE: DonateButton flow — amount presets (₹500/1000/2500/5000/custom), GatewayPicker (only enabled providers), Razorpay Checkout or manual UPI + UTR.
 * TYPE: component
 * CALLED BY: app/(app)/donations/page.tsx
 * CALLS: POST /api/payments/create-order, Razorpay checkout.js (window.Razorpay), POST /api/payments/verify, lib/actions/donations → submitUtr
 * EXPORTS: DonateForm
 * CONTROL FLOW: pick amount + provider → create-order → RAZORPAY: open checkout → handler → verify → success | MANUAL_UPI: show VPA/upi:// link → UTR → submitUtr
 * SIZE: medium
 */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { submitUtr } from '@/lib/actions/donations';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { cn, formatINR } from '@/lib/utils';
import type { PaymentProvider } from '@/types/database';

type RzpOptions = Record<string, unknown> & { handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void; modal: { ondismiss: () => void } };
type RzpCtor = new (o: RzpOptions) => { open: () => void; on: (e: string, cb: () => void) => void };
declare global { interface Window { Razorpay?: RzpCtor } }

const PRESETS = [500, 1000, 2500, 5000];

function loadRazorpay(): Promise<RzpCtor> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('load')));
    s.onerror = () => reject(new Error('load'));
    document.body.appendChild(s);
  });
}

type Props = { colleges: { id: string; name: string; providers: { provider: PaymentProvider; displayName: string }[] }[] };

export function DonateForm({ colleges }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [collegeId, setCollegeId] = useState(colleges[0]?.id ?? '');
  const [rupees, setRupees] = useState(1000);
  const [custom, setCustom] = useState('');
  const providers = colleges.find((c) => c.id === collegeId)?.providers ?? [];
  const [provider, setProvider] = useState<PaymentProvider | ''>(providers[0]?.provider ?? '');
  const [busy, setBusy] = useState(false);
  const [upi, setUpi] = useState<{ donationId: string; vpa: string; upiUrl: string; reference: string } | null>(null);
  const [utr, setUtr] = useState('');
  const amount = custom ? Math.round(Number(custom)) : rupees;
  const chosen = providers.some((p) => p.provider === provider) ? provider : providers[0]?.provider;

  async function donate() {
    if (!chosen || !(amount >= 1 && amount <= 500000)) return toast('Enter an amount between ₹1 and ₹5,00,000', 'error');
    setBusy(true);
    try {
      const res = await fetch('/api/payments/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collegeId, amountPaise: amount * 100, provider: chosen }) });
      const data = (await res.json()) as { error?: string; donationId: string; checkout: Record<string, unknown> };
      if (!res.ok) throw new Error(data.error ?? 'Could not start payment');
      if (chosen === 'MANUAL_UPI') {
        setUpi({ donationId: data.donationId, vpa: String(data.checkout.vpa), upiUrl: String(data.checkout.upiUrl), reference: String(data.checkout.reference) });
        return;
      }
      const Rzp = await loadRazorpay();
      const rzp = new Rzp({
        ...data.checkout, theme: { color: '#000a24' },
        handler: async (r) => {
          const v = await fetch('/api/payments/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r) });
          toast(v.ok ? 'Thank you! Payment received.' : 'Payment received — confirmation pending.', v.ok ? 'success' : 'info');
          router.refresh();
        },
        modal: { ondismiss: () => toast('Payment cancelled', 'info') },
      });
      rzp.on('payment.failed', () => toast('Payment failed. You were not charged.', 'error'));
      rzp.open();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Payment failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (upi) {
    return (
      <div className="space-y-4" data-testid="manual-upi-panel">
        <p className="text-body-md">Pay <b>{formatINR(amount * 100)}</b> to UPI ID <b className="font-code">{upi.vpa}</b> (reference {upi.reference}).</p>
        <a href={upi.upiUrl} className="inline-flex h-10 items-center rounded-xl bg-secondary px-4 text-label-md text-on-secondary md:hidden" data-testid="upi-open-app-link">Open UPI app</a>
        <Field label="UPI transaction reference (UTR)" htmlFor="utr" hint="12-digit number shown in your UPI app after paying"><Input id="utr" value={utr} onChange={(e) => setUtr(e.target.value)} data-testid="utr-input" /></Field>
        <Button loading={busy} data-testid="utr-submit-btn" onClick={async () => {
          setBusy(true);
          const r = await submitUtr({ donationId: upi.donationId, utr });
          setBusy(false);
          if (!r.ok) return toast(r.error, 'error');
          toast('Submitted. The college will confirm shortly.', 'success');
          setUpi(null);
          router.refresh();
        }}>Submit reference</Button>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="donate-form">
      {colleges.length > 1 && <Field label="College" htmlFor="d-college"><Select id="d-college" value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>{colleges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Amount">
        {PRESETS.map((p) => (
          <button key={p} type="button" role="radio" aria-checked={!custom && rupees === p} onClick={() => { setRupees(p); setCustom(''); }} data-testid={`amount-preset-${p}`}
            className={cn('rounded-xl border px-4 py-2 text-label-md', !custom && rupees === p ? 'border-secondary bg-secondary-container/40' : 'border-outline-variant')}>{formatINR(p * 100)}</button>
        ))}
        <Input aria-label="Custom amount in rupees" inputMode="numeric" placeholder="Custom ₹" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))} className="w-36" data-testid="amount-custom-input" />
      </div>
      {providers.length === 0 ? <p className="text-body-md text-on-surface-variant" data-testid="no-gateways">Online giving is not set up for this college yet.</p> : (
        <fieldset className="space-y-2" data-testid="gateway-picker"><legend className="mb-1 text-label-md">Pay with</legend>
          {providers.map((p) => (
            <label key={p.provider} className="flex items-center gap-2 text-body-md"><input type="radio" name="provider" checked={chosen === p.provider} onChange={() => setProvider(p.provider)} className="accent-[#006b5f]" data-testid={`gateway-option-${p.provider.toLowerCase()}`} />{p.displayName}</label>
          ))}
        </fieldset>
      )}
      <Button size="lg" loading={busy} disabled={providers.length === 0} onClick={donate} data-testid="donate-btn">Donate {amount > 0 ? formatINR(amount * 100) : ''}</Button>
    </div>
  );
}
