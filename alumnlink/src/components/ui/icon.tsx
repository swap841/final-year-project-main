/**
 * FILE: src/components/ui/icon.tsx
 * PURPOSE: Material Symbols Outlined icon (font loaded in app/layout.tsx).
 * TYPE: component
 * CALLED BY: buttons, nav, badges, empty states
 * CALLS: lib/utils → cn
 * EXPORTS: Icon
 * CONTROL FLOW: renders <span class="material-symbols-outlined">name</span>, aria-hidden by default
 * SIZE: small
 */
import { cn } from '@/lib/utils';

export function Icon({ name, className, filled }: { name: string; className?: string; filled?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn('material-symbols-outlined select-none leading-none', className)}
      style={filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
    >
      {name}
    </span>
  );
}
