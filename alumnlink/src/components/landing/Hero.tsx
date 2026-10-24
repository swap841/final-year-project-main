'use client';
/**
 * FILE: src/components/landing/Hero.tsx
 * PURPOSE: Landing hero — headline, CTAs, and the lazy 3D network (static SVG fallback for reduced motion / low-power / no WebGL).
 * TYPE: component
 * CALLED BY: app/(public)/page.tsx
 * CALLS: next/dynamic → components/landing/NetworkScene, components/ui/button
 * EXPORTS: Hero
 * CONTROL FLOW: mount → capability check → render 3D or SVG; role labels are HTML overlays
 * SIZE: small
 */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';

const NetworkScene = dynamic(() => import('@/components/landing/NetworkScene'), { ssr: false, loading: () => <StaticNetwork /> });

function StaticNetwork() {
  const pts = [[70, 70], [330, 75], [80, 300], [325, 295]];
  return (
    <svg viewBox="0 0 400 370" className="h-full w-full" aria-hidden>
      <defs><radialGradient id="g"><stop offset="0" stopColor="#62fae3" stopOpacity=".5" /><stop offset="1" stopColor="#62fae3" stopOpacity="0" /></radialGradient></defs>
      <circle cx="200" cy="185" r="110" fill="url(#g)" />
      {pts.map(([x, y], i) => <line key={i} x1="200" y1="185" x2={x} y2={y} stroke="#b9c6ea" strokeWidth="2" strokeDasharray="6 5" />)}
      {pts.map(([x, y], i) => <circle key={`c${i}`} cx={x} cy={y} r="18" fill="#d9e2ff" stroke="#3a4664" strokeWidth="2" />)}
      <circle cx="200" cy="185" r="38" fill="#3cddc7" stroke="#006b5f" strokeWidth="3" />
    </svg>
  );
}

const LABELS = [
  { t: 'ALUMNI', c: 'left-[4%] top-[12%]' }, { t: 'FACULTY', c: 'right-[4%] top-[12%]' },
  { t: 'STUDENT', c: 'left-[4%] bottom-[12%]' }, { t: 'INDUSTRY', c: 'right-[4%] bottom-[12%]' },
];

export function Hero() {
  const [use3d, setUse3d] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowPower = (navigator.hardwareConcurrency ?? 4) <= 2;
    const webgl = (() => {
      try {
        return !!document.createElement('canvas').getContext('webgl2');
      } catch {
        return false;
      }
    })();
    setUse3d(!reduced && !lowPower && webgl);
  }, []);

  return (
    <section className="relative overflow-hidden bg-primary text-on-primary">
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
      <div className="relative mx-auto grid max-w-content items-center gap-10 px-4 pb-16 pt-14 md:grid-cols-2 md:px-8 md:pb-24 md:pt-20">
        <div className="animate-rise">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-on-primary-fixed-variant bg-primary-container px-3 py-1 text-label-sm text-secondary-fixed-dim">
            <Icon name="verified" className="text-[16px]" /> Verified by your college
          </span>
          <h1 className="mt-5 text-headline-xl-mobile md:text-[52px] md:leading-[60px] md:tracking-[-0.03em] font-semibold">
            The trusted network for your college&apos;s students &amp; alumni.
          </h1>
          <p className="mt-5 max-w-xl text-body-lg text-primary-fixed-dim">
            Every profile is approved by faculty. Find mentors, referrals and batchmates across India — without fake accounts or spam.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className={buttonVariants({ variant: 'secondary', size: 'lg' })} data-testid="hero-join-btn">Join your college <Icon name="arrow_forward" /></Link>
            <Link href="/directory" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'border-white/30 bg-transparent text-white hover:bg-white/10')} data-testid="hero-directory-btn">Browse directory</Link>
          </div>
        </div>
        <div className="relative mx-auto aspect-[400/370] w-full max-w-[520px]" data-testid="hero-visual">
          {use3d ? <NetworkScene /> : <StaticNetwork />}
          {LABELS.map((l) => (
            <span key={l.t} className={`absolute ${l.c} rounded-full bg-primary-container/80 px-2.5 py-1 font-code text-caption tracking-widest text-primary-fixed backdrop-blur`}>{l.t}</span>
          ))}
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 translate-y-12 rounded-full bg-secondary-container px-2.5 py-1 font-code text-caption tracking-widest text-on-secondary-fixed">VERIFIED</span>
        </div>
      </div>
    </section>
  );
}
