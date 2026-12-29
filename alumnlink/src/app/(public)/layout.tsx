/**
 * FILE: src/app/(public)/layout.tsx
 * PURPOSE: Public layout — Navbar + Footer around landing, login, directory, jobs, events, invite.
 * TYPE: layout
 * CALLED BY: Next.js for app/(public)/**
 * CALLS: components/landing/Navbar, Footer, components/layout/CookieConsent
 * EXPORTS: default PublicLayout
 * CONTROL FLOW: wrap children
 * SIZE: small
 */
import type { ReactNode } from 'react';
import { Navbar } from '@/components/landing/Navbar';
import { Footer } from '@/components/landing/Footer';
import { CookieConsent } from '@/components/layout/CookieConsent';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <CookieConsent />
    </div>
  );
}
