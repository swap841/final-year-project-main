/**
 * FILE: src/components/layout/Logo.tsx
 * PURPOSE: AlumnLink wordmark + node glyph.
 * TYPE: component
 * CALLED BY: components/landing/Navbar, Footer, components/layout/Sidebar, app/(public)/login, onboarding layout
 * CALLS: next/link
 * EXPORTS: Logo
 * CONTROL FLOW: presentational link to "/"
 * SIZE: small
 */
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn('inline-flex items-center gap-2', className)} data-testid="logo-link" aria-label="AlumnLink home">
      <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden>
        <rect width="64" height="64" rx="14" fill={inverted ? '#ffffff' : '#000a24'} />
        <circle cx="32" cy="32" r="7" fill="#3cddc7" />
        <path d="M16 18L32 32L48 18M16 46L32 32L48 46" stroke={inverted ? '#000a24' : '#b9c6ea'} strokeWidth="3" fill="none" />
      </svg>
      <span className={cn('text-headline-sm tracking-tight', inverted ? 'text-on-primary' : 'text-primary')}>AlumnLink</span>
    </Link>
  );
}
