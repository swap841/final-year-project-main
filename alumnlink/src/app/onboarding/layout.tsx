/**
 * FILE: src/app/onboarding/layout.tsx
 * PURPOSE: Minimal centred layout for onboarding steps (no sidebar).
 * TYPE: layout
 * CALLED BY: Next.js for /onboarding/*
 * CALLS: components/layout/Logo
 * EXPORTS: default OnboardingLayout, dynamic
 * CONTROL FLOW: wrap children
 * SIZE: small
 */
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Logo } from '@/components/layout/Logo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface-container-low">
      <header className="flex h-16 items-center justify-between border-b border-outline-variant bg-surface-container-lowest px-4 md:px-8">
        <Logo />
        <form action="/auth/signout" method="post"><button className="text-label-md text-on-surface-variant hover:text-error" data-testid="onboarding-signout">Sign out</button></form>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-10">{children}</main>
    </div>
  );
}
