/**
 * FILE: src/components/landing/Navbar.tsx
 * PURPOSE: Public top navigation (Directory, Jobs, Events, Sign in).
 * TYPE: component
 * CALLED BY: app/(public)/layout.tsx
 * CALLS: components/layout/Logo, next/link
 * EXPORTS: Navbar
 * CONTROL FLOW: presentational
 * SIZE: small
 */
import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';
import { buttonVariants } from '@/components/ui/button';

const LINKS = [{ href: '/directory', label: 'Directory' }, { href: '/jobs', label: 'Jobs' }, { href: '/events', label: 'Events' }];

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-outline-variant/70 bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-content items-center justify-between px-4 md:px-8">
        <Logo />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Public">
          {LINKS.map((l) => <Link key={l.href} href={l.href} className="text-label-md text-on-surface-variant hover:text-on-surface" data-testid={`public-nav-${l.label.toLowerCase()}`}>{l.label}</Link>)}
        </nav>
        <Link href="/login" className={buttonVariants({ size: 'sm' })} data-testid="navbar-signin-btn">Sign in</Link>
      </div>
      <nav className="flex justify-center gap-6 border-t border-outline-variant/50 py-2 md:hidden" aria-label="Public mobile">
        {LINKS.map((l) => <Link key={l.href} href={l.href} className="text-label-sm text-on-surface-variant">{l.label}</Link>)}
      </nav>
    </header>
  );
}
