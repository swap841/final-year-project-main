'use client';
/**
 * FILE: src/components/layout/TopBar.tsx
 * PURPOSE: App top bar — page context, NotificationBell, enable-push prompt, user menu with sign out.
 * TYPE: component
 * CALLED BY: components/layout/AppShell.tsx
 * CALLS: hooks/useUser, components/notifications/NotificationBell, components/notifications/PushPrompt, /auth/signout (POST form)
 * EXPORTS: TopBar
 * CONTROL FLOW: render → bell subscribes to realtime → menu toggle → sign-out form posts to /auth/signout
 * SIZE: small
 */
import Link from 'next/link';
import { useState } from 'react';
import { useUser } from '@/hooks/useUser';
import { Avatar } from '@/components/ui/display';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { PushPrompt } from '@/components/notifications/PushPrompt';
import { Logo } from '@/components/layout/Logo';

export function TopBar() {
  const user = useUser();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-outline-variant bg-surface/90 px-4 backdrop-blur-md md:px-8">
      <div className="md:hidden"><Logo /></div>
      <div className="hidden md:block" />
      <div className="flex items-center gap-2">
        <PushPrompt compact />
        <NotificationBell />
        <div className="relative">
          <button onClick={() => setOpen((o) => !o)} aria-label="Account menu" aria-expanded={open} data-testid="user-menu-btn" className="rounded-[9999px] focus-visible:ring-2 focus-visible:ring-secondary">
            <Avatar name={user.name} src={user.photoUrl} size={36} />
          </button>
          {open && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-outline-variant bg-surface-container-lowest p-2 shadow-lg" onMouseLeave={() => setOpen(false)}>
              <p className="truncate px-3 py-2 text-label-md text-on-surface">{user.name ?? user.email}</p>
              <Link href={`/profile/${user.id}`} className="block rounded-lg px-3 py-2 text-body-md hover:bg-surface-container" data-testid="menu-profile">My profile</Link>
              <Link href="/profile/edit" className="block rounded-lg px-3 py-2 text-body-md hover:bg-surface-container" data-testid="menu-edit-profile">Edit profile</Link>
              <form action="/auth/signout" method="post">
                <button className="w-full rounded-lg px-3 py-2 text-left text-body-md text-error hover:bg-error-container" data-testid="menu-signout">Sign out</button>
              </form>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
