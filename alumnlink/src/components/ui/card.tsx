/**
 * FILE: src/components/ui/card.tsx
 * PURPOSE: Surface container + header/title helpers.
 * TYPE: component
 * CALLED BY: dashboards, forms, lists across app
 * CALLS: lib/utils → cn
 * EXPORTS: Card, CardHeader
 * CONTROL FLOW: presentational
 * SIZE: small
 */
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-xl border border-outline-variant bg-surface-container-lowest p-5', className)} {...props} />;
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-headline-sm text-on-surface">{title}</h2>
        {description && <p className="mt-1 text-body-sm text-on-surface-variant">{description}</p>}
      </div>
      {action}
    </div>
  );
}
