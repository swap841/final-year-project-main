/**
 * FILE: src/components/ui/table.tsx
 * PURPOSE: Responsive table primitives + range Pagination (page size 20, URL ?page=).
 * TYPE: component
 * CALLED BY: admin lists (universities, colleges, staff, donations, audit, students, alumni), approval queues
 * CALLS: next/link, lib/utils → cn
 * EXPORTS: Table, Th, Td, Pagination, pageRange(page)
 * CONTROL FLOW: Pagination builds hrefs preserving other search params
 * SIZE: small
 */
import Link from 'next/link';
import type { HTMLAttributes, ReactNode, TdHTMLAttributes } from 'react';
import { PAGE_SIZE } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function Table({ children, testId }: { children: ReactNode; testId?: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest" data-testid={testId}>
      <table className="w-full min-w-[560px] text-left text-body-md">{children}</table>
    </div>
  );
}

export function Th({ className, ...p }: HTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn('border-b border-outline-variant bg-surface-container-low px-4 py-3 text-label-sm uppercase text-on-surface-variant', className)} {...p} />;
}

export function Td({ className, ...p }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('border-b border-outline-variant/60 px-4 py-3 align-middle text-on-surface', className)} {...p} />;
}

export function pageRange(pageParam: string | string[] | undefined): { page: number; from: number; to: number } {
  const page = Math.max(1, Number(Array.isArray(pageParam) ? pageParam[0] : pageParam) || 1);
  return { page, from: (page - 1) * PAGE_SIZE, to: page * PAGE_SIZE - 1 };
}

export function Pagination({ page, total, basePath, params = {} }: { page: number; total: number; basePath: string; params?: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    sp.set('page', String(p));
    return `${basePath}?${sp.toString()}`;
  };
  const cls = 'rounded-xl border border-outline-variant px-3 py-1.5 text-label-md';
  return (
    <nav className="mt-4 flex items-center justify-between" aria-label="Pagination" data-testid="pagination">
      <p className="text-body-sm text-on-surface-variant">Page {page} of {pages} · {total} total</p>
      <div className="flex gap-2">
        {page > 1 ? <Link className={cls} href={href(page - 1)} data-testid="pagination-prev">Previous</Link> : <span className={cn(cls, 'opacity-40')}>Previous</span>}
        {page < pages ? <Link className={cls} href={href(page + 1)} data-testid="pagination-next">Next</Link> : <span className={cn(cls, 'opacity-40')}>Next</span>}
      </div>
    </nav>
  );
}
