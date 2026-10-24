'use client';
/**
 * FILE: src/components/layout/Sidebar.tsx
 * PURPOSE: Desktop sidebar + mobile bottom nav built from ROLE_NAV for every role the user holds.
 * TYPE: component
 * CALLED BY: components/layout/AppShell.tsx
 * CALLS: hooks/useUser, lib/constants → ROLE_NAV/ROLE_LABELS, next/navigation → usePathname
 * EXPORTS: Sidebar, MobileNav, navFor(roles)
 * CONTROL FLOW: roles → merged nav items (dedup by href) → highlight active pathname
 * SIZE: small
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ROLE_LABELS, ROLE_NAV, ROLE_PRIORITY, type NavItem } from '@/lib/constants';
import { useUser } from '@/hooks/useUser';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { Logo } from '@/components/layout/Logo';
import type { UserRole } from '@/types/database';

const TAIL: NavItem[] = [
  { href: '/notifications', label: 'Notifications', icon: 'notifications' },
  { href: '/settings/account', label: 'Settings', icon: 'settings' },
];

function navFor(roles: UserRole[]): NavItem[] {
  const seen = new Set<string>();
  const ordered = ROLE_PRIORITY.filter((r) => roles.includes(r));
  return [...ordered.flatMap((r) => ROLE_NAV[r]), ...TAIL].filter((i) => (seen.has(i.href) ? false : (seen.add(i.href), true)));
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <ul className="space-y-0.5">
      {items.map((i) => {
        const active = path === i.href || path.startsWith(`${i.href}/`);
        return (
          <li key={i.href}>
            <Link href={i.href} onClick={onNavigate} data-testid={`nav-${i.href.replace(/\//g, '-').slice(1)}`}
              className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-label-md transition-colors', active ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container')}>
              <Icon name={i.icon} className="text-[20px]" />
              {i.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Sidebar() {
  const user = useUser();
  const top = ROLE_PRIORITY.find((r) => user.roles.includes(r));
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-outline-variant bg-surface-container-lowest px-4 py-5 md:flex">
      <Logo />
      {top && <p className="mt-6 px-3 text-caption uppercase text-outline">{ROLE_LABELS[top]}</p>}
      <nav className="mt-2 flex-1 overflow-y-auto" aria-label="Main"><NavLinks items={navFor(user.roles)} /></nav>
    </aside>
  );
}

export function MobileNav() {
  const user = useUser();
  const [open, setOpen] = useState(false);
  const items = navFor(user.roles);
  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-outline-variant bg-surface-container-lowest md:hidden" aria-label="Mobile">
        {items.slice(0, 4).map((i) => (
          <Link key={i.href} href={i.href} className="flex flex-col items-center gap-0.5 py-2 text-caption text-on-surface-variant" data-testid={`mobile-nav-${i.label.toLowerCase().replace(/\s+/g, '-')}`}>
            <Icon name={i.icon} className="text-[22px]" />
            <span className="max-w-full truncate px-1">{i.label}</span>
          </Link>
        ))}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-caption text-on-surface-variant" aria-label="Open menu" data-testid="mobile-nav-more">
          <Icon name="menu" className="text-[22px]" />More
        </button>
      </nav>
      {open && (
        <div className="fixed inset-0 z-50 bg-primary/40 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-surface-container-lowest p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><Logo /><button aria-label="Close menu" onClick={() => setOpen(false)}><Icon name="close" /></button></div>
            <NavLinks items={items} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
