/**
 * FILE: src/components/ui/display.tsx
 * PURPOSE: Small display primitives — Avatar (initials fallback), Skeleton, EmptyState, StatCard, PageHeader.
 * TYPE: component
 * CALLED BY: almost every page, loading.tsx files
 * CALLS: next/image for Supabase/Google avatars (resized + WebP, AL-13), lib/utils → initials/cn, components/ui/icon
 * EXPORTS: Avatar, Skeleton, EmptyState, StatCard, PageHeader, ListSkeleton
 * CONTROL FLOW: presentational
 * SIZE: small
 */
import Image from 'next/image';
import type { ReactNode } from 'react';
import { cn, formatNumber, initials } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';

export function Avatar({ name, src, size = 40, className }: { name?: string | null; src?: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38) };
  if (src) {
    return <Image src={src} alt={name ?? 'Avatar'} width={size} height={size} style={{ width: size, height: size }} className={cn('rounded-[9999px] object-cover', className)} referrerPolicy="no-referrer" />;
  }
  return (
    <span style={style} aria-label={name ?? 'Avatar'} className={cn('inline-flex shrink-0 items-center justify-center rounded-[9999px] bg-primary-fixed font-semibold text-on-primary-fixed', className)}>
      {initials(name)}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-surface-container', className)} />;
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3" data-testid="list-skeleton">
      <Skeleton className="h-8 w-48" />
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}
    </div>
  );
}

export function EmptyState({ icon = 'inbox', title, description, action }: { icon?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-12 text-center" data-testid="empty-state">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-[9999px] bg-surface-container"><Icon name={icon} className="text-on-primary-fixed-variant" /></span>
      <p className="text-headline-sm text-on-surface">{title}</p>
      {description && <p className="mt-1 max-w-sm text-body-md text-on-surface-variant">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon, hint, testId }: { label: string; value: number | string | null; icon: string; hint?: string; testId?: string }) {
  return (
    <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5" data-testid={testId}>
      <div className="flex items-center justify-between">
        <p className="text-label-md text-on-surface-variant">{label}</p>
        <Icon name={icon} className="text-secondary" />
      </div>
      <p className="mt-3 text-headline-lg text-on-surface">{value === null ? '—' : typeof value === 'number' ? formatNumber(value) : value}</p>
      {hint && <p className="mt-1 text-body-sm text-on-surface-variant">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-headline-xl-mobile text-on-surface md:text-headline-xl">{title}</h1>
        {description && <p className="mt-1 text-body-md text-on-surface-variant">{description}</p>}
      </div>
      {action}
    </div>
  );
}
