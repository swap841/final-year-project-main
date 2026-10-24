/**
 * FILE: src/components/layout/AppShell.tsx
 * PURPOSE: Authenticated shell — loads session + profile on the server, provides UserProvider, renders Sidebar/TopBar/MobileNav.
 * TYPE: component
 * CALLED BY: app/(app)/layout.tsx
 * CALLS: lib/permissions → getSession, lib/supabase/server (users row), hooks/useUser → UserProvider, components/providers/PushProvider
 * EXPORTS: AppShell
 * CONTROL FLOW: 1. getSession (null → redirect /login) → 2. load users row → 3. render shell with children
 * SIZE: small
 */
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getSession } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { UserProvider } from '@/hooks/useUser';
import { Sidebar, MobileNav } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { PushProvider } from '@/components/providers/PushProvider';

export async function AppShell({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  const supabase = await createClient();
  const { data: profile } = await supabase.from('users').select('name, photo_url').eq('id', session.userId).maybeSingle();
  const user = { id: session.userId, email: session.email, name: profile?.name ?? null, photoUrl: profile?.photo_url ?? null, roles: session.roleNames, verified: session.verified };
  return (
    <UserProvider user={user}>
      <PushProvider />
      <div className="flex min-h-screen bg-background">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="mx-auto w-full max-w-content flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
        </div>
      </div>
      <MobileNav />
    </UserProvider>
  );
}
