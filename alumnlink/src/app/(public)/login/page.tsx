/**
 * FILE: src/app/(public)/login/page.tsx
 * PURPOSE: Sign-in page (Google via Supabase Auth only).
 * TYPE: page
 * CALLED BY: GET /login (middleware redirects unauthenticated users here with ?next=)
 * CALLS: components/onboarding/GoogleButton, lib/utils → safeNextPath
 * EXPORTS: default LoginPage, metadata
 * CONTROL FLOW: pick role (?as=) → click Google → /auth/callback → role-select prefilled (student/alumni) or role home (invited staff)
 * SIZE: small
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { GoogleButton } from '@/components/onboarding/GoogleButton';
import { Icon } from '@/components/ui/icon';
import { safeNextPath } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to AlumnLink with Google.',
  robots: { index: false, follow: true },
};

const ROLES = [
  { as: 'student', label: 'Student', icon: 'school', hint: 'Choose your college after sign-in, then upload your college ID for faculty approval.' },
  { as: 'alumni', label: 'Alumni', icon: 'workspace_premium', hint: 'Choose your college after sign-in, then upload a degree or marksheet for faculty approval.' },
  { as: 'staff', label: 'Faculty / TPO / Admin', icon: 'badge', hint: 'Staff accounts are invite-only. Sign in with the exact email your invite was sent to.' },
] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; as?: string }> }) {
  const sp = await searchParams;
  const picked = ROLES.find((r) => r.as === sp.as) ?? ROLES[0];
  const roleNext = picked.as === 'staff' ? undefined : `/onboarding/role-select?role=${picked.as.toUpperCase()}`;
  const next = safeNextPath(sp.next) ?? roleNext;
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 md:py-24">
      <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8">
        <h1 className="text-headline-lg text-on-surface">Welcome to AlumnLink</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">Sign in with the Google account you use for college or work. Staff: use the email your invite was sent to.</p>
        {sp.error && <p role="alert" className="mt-4 rounded-lg bg-error-container px-3 py-2 text-body-sm text-on-error-container" data-testid="login-error">Sign-in failed. Please try again.</p>}
        <p className="mt-6 text-label-md text-on-surface">I am a</p>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="I am a">
          {ROLES.map((r) => (
            <Link key={r.as} href={`/login?as=${r.as}${sp.next ? `&next=${encodeURIComponent(sp.next)}` : ''}`} replace scroll={false} role="radio" aria-checked={picked.as === r.as} data-testid={`login-role-${r.as}`}
              className={cn('flex flex-col items-center gap-1 rounded-xl border p-3 text-center text-label-md transition-colors', picked.as === r.as ? 'border-secondary bg-secondary-container/30 text-on-surface' : 'border-outline-variant text-on-surface-variant hover:border-secondary')}>
              <Icon name={r.icon} className="text-[22px] text-secondary" />{r.label}
            </Link>
          ))}
        </div>
        <p className="mt-3 text-body-sm text-on-surface-variant" data-testid="login-role-hint">{picked.hint}</p>
        <div className="mt-6"><GoogleButton next={next} /></div>
        <ul className="mt-6 space-y-2 text-body-sm text-on-surface-variant">
          <li className="flex gap-2"><Icon name="lock" className="text-[18px] text-secondary" />We never post anything on your behalf.</li>
          <li className="flex gap-2"><Icon name="verified_user" className="text-[18px] text-secondary" />Profiles are visible only after college verification.</li>
        </ul>
      </div>
    </div>
  );
}
