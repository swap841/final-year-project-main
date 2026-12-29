/**
 * FILE: src/components/landing/Footer.tsx
 * PURPOSE: Public footer.
 * TYPE: component
 * CALLED BY: app/(public)/layout.tsx
 * CALLS: components/layout/Logo
 * EXPORTS: Footer
 * CONTROL FLOW: presentational
 * SIZE: small
 */
import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';

export function Footer() {
  return (
    <footer className="border-t border-outline-variant bg-surface-container-lowest">
      <div className="mx-auto flex max-w-content flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-8">
        <div>
          <Logo />
          <p className="mt-2 max-w-sm text-body-sm text-on-surface-variant">Verified alumni and student networking for Indian universities and colleges.</p>
        </div>
        <nav className="flex flex-wrap gap-5 text-label-md text-on-surface-variant" aria-label="Footer">
          <Link href="/directory">Directory</Link><Link href="/jobs">Jobs</Link><Link href="/events">Events</Link>
          <Link href="/about">About us</Link><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/login">Sign in</Link>
        </nav>
        <p className="text-body-sm text-outline">© {new Date().getFullYear()} AlumnLink · Made by project group 3</p>
      </div>
    </footer>
  );
}
