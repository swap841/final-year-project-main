/**
 * FILE: src/components/ui/tabs.tsx
 * PURPOSE: URL-param controlled tabs (?tab=) rendered as links — server-component friendly.
 * TYPE: component
 * CALLED BY: connections page, verification queue, approval pages, donations
 * CALLS: next/link, lib/utils → cn
 * EXPORTS: Tabs
 * CONTROL FLOW: click → navigates to ?tab=value → page re-renders with that filter
 * SIZE: small
 */
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Tabs({ tabs, active, basePath, param = 'tab' }: { tabs: { value: string; label: string }[]; active: string; basePath: string; param?: string }) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-outline-variant">
      {tabs.map((t) => (
        <Link
          key={t.value}
          role="tab"
          aria-selected={active === t.value}
          href={`${basePath}?${param}=${t.value}`}
          data-testid={`tab-${t.value.toLowerCase()}`}
          className={cn(
            '-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-label-md transition-colors',
            active === t.value ? 'border-secondary text-on-surface' : 'border-transparent text-on-surface-variant hover:text-on-surface',
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
