/**
 * FILE: src/components/landing/Sections.tsx
 * PURPOSE: Landing sections — live Stats, HowItWorks (3 steps), RoleShowcase (2×2 bento), Testimonial (DB-driven, hidden if absent), CTABanner.
 * TYPE: component
 * CALLED BY: app/(public)/page.tsx
 * CALLS: components/ui/icon, components/ui/display → Avatar, lib/utils → formatNumber
 * EXPORTS: Stats, HowItWorks, RoleShowcase, Testimonial, CTABanner
 * CONTROL FLOW: presentational; values come from public_stats() / platform_settings via props
 * SIZE: medium
 */
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/display';
import { buttonVariants } from '@/components/ui/button';
import { formatNumber } from '@/lib/utils';
import type { PublicStats } from '@/types/database';

export function Stats({ stats }: { stats: PublicStats | null }) {
  const items = [
    { k: 'verified_users', l: 'Verified members', i: 'verified_user' },
    { k: 'colleges', l: 'Colleges', i: 'school' },
    { k: 'open_jobs', l: 'Open jobs', i: 'work' },
    { k: 'connections', l: 'Connections made', i: 'diversity_3' },
  ] as const;
  return (
    <section className="border-b border-outline-variant bg-surface-container-lowest" aria-label="Platform statistics">
      <div className="mx-auto grid max-w-content grid-cols-2 gap-px bg-outline-variant/50 md:grid-cols-4">
        {items.map((s) => (
          <div key={s.k} className="bg-surface-container-lowest px-4 py-8 md:px-8" data-testid={`landing-stat-${s.k}`}>
            <Icon name={s.i} className="text-secondary" />
            <p className="mt-2 text-headline-lg text-on-surface">{typeof stats?.[s.k] === 'number' ? formatNumber(stats[s.k]) : '—'}</p>
            <p className="text-body-sm text-on-surface-variant">{s.l}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  { i: 'login', t: 'Sign in with Google', d: 'One tap. No passwords to remember.' },
  { i: 'badge', t: 'Verify with your college ID', d: 'Faculty of your college reviews and approves you.' },
  { i: 'hub', t: 'Connect with confidence', d: 'Message, find jobs, attend events, give back.' },
];

export function HowItWorks() {
  return (
    <section className="mx-auto max-w-content px-4 py-20 md:px-8">
      <p className="font-code text-caption uppercase tracking-widest text-secondary">How it works</p>
      <h2 className="mt-2 text-headline-lg text-on-surface">Three steps to a network you can trust</h2>
      <ol className="mt-10 grid gap-6 md:grid-cols-3">
        {STEPS.map((s, idx) => (
          <li key={s.t} className="relative rounded-xl border border-outline-variant bg-surface-container-lowest p-6 animate-rise" style={{ animationDelay: `${idx * 120}ms` }}>
            <span className="font-code text-label-sm text-outline">0{idx + 1}</span>
            <Icon name={s.i} className="mt-3 block text-[28px] text-primary" />
            <h3 className="mt-3 text-headline-sm text-on-surface">{s.t}</h3>
            <p className="mt-1 text-body-md text-on-surface-variant">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const ROLES = [
  { i: 'school', t: 'Students', d: 'Find mentors, internships and seniors from your own college.', c: 'md:col-span-2 bg-primary text-on-primary', sub: 'text-primary-fixed-dim' },
  { i: 'workspace_premium', t: 'Alumni', d: 'Refer juniors, post jobs and support your alma mater.', c: 'bg-secondary-container text-on-secondary-fixed', sub: 'text-on-secondary-fixed-variant' },
  { i: 'co_present', t: 'Faculty', d: 'Verify members and run department events in minutes.', c: 'bg-surface-container text-on-surface', sub: 'text-on-surface-variant' },
  { i: 'business_center', t: 'Placement officers', d: 'Approve openings and track placement outcomes.', c: 'md:col-span-2 bg-surface-container-lowest border border-outline-variant text-on-surface', sub: 'text-on-surface-variant' },
];

export function RoleShowcase() {
  return (
    <section className="bg-surface-container-low">
      <div className="mx-auto max-w-content px-4 py-20 md:px-8">
        <p className="font-code text-caption uppercase tracking-widest text-secondary">Built for everyone on campus</p>
        <h2 className="mt-2 text-headline-lg text-on-surface">One platform, the right tools for each role</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r.t} className={`rounded-xl p-7 ${r.c}`}>
              <Icon name={r.i} className="text-[30px]" />
              <h3 className="mt-6 text-headline-sm">{r.t}</h3>
              <p className={`mt-1 text-body-md ${r.sub}`}>{r.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export type TestimonialData = { quote: string; name: string; role: string };

export function Testimonial({ data }: { data: TestimonialData | null }) {
  if (!data) return null;
  return (
    <section className="mx-auto max-w-content px-4 py-20 md:px-8" data-testid="landing-testimonial">
      <figure className="mx-auto max-w-3xl text-center">
        <Icon name="format_quote" className="text-[40px] text-secondary" />
        <blockquote className="mt-4 text-headline-sm text-on-surface md:text-headline-lg">{data.quote}</blockquote>
        <figcaption className="mt-6 flex items-center justify-center gap-3">
          <Avatar name={data.name} size={40} />
          <span className="text-left"><span className="block text-label-md text-on-surface">{data.name}</span><span className="block text-body-sm text-on-surface-variant">{data.role}</span></span>
        </figcaption>
      </figure>
    </section>
  );
}

export function CTABanner({ colleges }: { colleges: number | null }) {
  return (
    <section className="mx-auto max-w-content px-4 pb-20 md:px-8">
      <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-primary-container p-8 text-on-primary md:flex-row md:items-center md:p-12">
        <div>
          <h2 className="text-headline-lg">Is your college on AlumnLink?</h2>
          <p className="mt-1 text-body-md text-primary-fixed-dim">{colleges ? `${formatNumber(colleges)} colleges are already onboard.` : 'Sign in and pick your college to get verified.'}</p>
        </div>
        <Link href="/login" className={buttonVariants({ variant: 'secondary', size: 'lg' })} data-testid="cta-join-btn">Get verified</Link>
      </div>
    </section>
  );
}
