'use client';
/**
 * FILE: src/components/layout/CookieConsent.tsx
 * PURPOSE: A small notice on the public pages that asks the visitor to allow the sign-in cookie.
 *          The Supabase session cookie already lasts 400 days, so "staying logged in next time" works
 *          without any change — this only tells the visitor and remembers that they said OK (localStorage).
 * TYPE: component
 * CALLED BY: app/(public)/layout.tsx
 * CALLS: localStorage, components/ui/button
 * EXPORTS: CookieConsent
 * CONTROL FLOW: mount → no localStorage key → show → "Got it" → key set → hidden
 * SIZE: small
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

const KEY = 'alumnlink_cookie_consent';

export function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setShow(true);
    } catch {
      // storage blocked (private mode) — do not show the notice
    }
  }, []);

  if (!show) return null;

  const accept = () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      // ignore
    }
    setShow(false);
  };

  return (
    <div role="dialog" aria-label="Cookie notice" data-testid="cookie-consent"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-lg">
      <p className="min-w-0 flex-1 text-body-sm text-on-surface">
        We store one cookie to keep you signed in, so you do not have to log in again next time. No tracking, no ads.{' '}
        <Link href="/privacy" className="text-secondary underline">Privacy policy</Link>
      </p>
      <Button size="sm" onClick={accept} data-testid="cookie-consent-accept">Got it</Button>
    </div>
  );
}
