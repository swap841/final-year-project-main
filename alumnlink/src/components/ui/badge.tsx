/**
 * FILE: src/components/ui/badge.tsx
 * PURPOSE: Status/role badge (pill, soft, verified, warning, danger).
 * TYPE: component
 * CALLED BY: lists, profile, approvals, StatusBadge
 * CALLS: class-variance-authority, components/ui/icon
 * EXPORTS: Badge, StatusBadge
 * CONTROL FLOW: presentational; StatusBadge maps DB status → tone
 * SIZE: small
 */
import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';

const badge = cva('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption uppercase', {
  variants: {
    tone: {
      pill: 'border border-outline-variant text-on-surface-variant',
      soft: 'bg-surface-container text-on-primary-fixed-variant',
      verified: 'bg-secondary-container/60 text-on-secondary-fixed-variant',
      warning: 'bg-[#fff1c2] text-[#6b4f00]',
      danger: 'bg-error-container text-on-error-container',
    },
  },
  defaultVariants: { tone: 'soft' },
});

export function Badge({ className, tone, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ tone }), className)} {...props} />;
}

const TONES: Record<string, VariantProps<typeof badge>['tone']> = {
  APPROVED: 'verified', PAID: 'verified', ACCEPTED: 'verified', ACTIVE: 'verified', COMPLETED: 'verified',
  PENDING: 'warning', CREATED: 'warning', NEEDS_CORRECTION: 'warning', DRAFT: 'pill',
  REJECTED: 'danger', FAILED: 'danger', REVOKED: 'danger', EXPIRED: 'pill', CLOSED: 'pill', REFUNDED: 'pill',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={TONES[status] ?? 'soft'} data-testid={`status-${status.toLowerCase()}`}>
      {status === 'APPROVED' && <Icon name="verified" className="text-[14px]" />}
      {status.replace('_', ' ')}
    </Badge>
  );
}
