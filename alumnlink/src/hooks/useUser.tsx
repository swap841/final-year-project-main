'use client';
/**
 * FILE: src/hooks/useUser.tsx
 * PURPOSE: Current user context (id, name, photo, roles, verified) provided by AppShell; useRole helper.
 * TYPE: hook
 * CALLED BY: components/layout/AppShell.tsx (UserProvider), Sidebar, TopBar, NotificationBell, ChatWindow, forms
 * CALLS: none
 * EXPORTS: UserProvider, useUser(), useRole(role), CurrentUser
 * CONTROL FLOW: server AppShell passes data → context → client components read it
 * SIZE: small
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { UserRole } from '@/types/database';

export type CurrentUser = { id: string; email: string; name: string | null; photoUrl: string | null; roles: UserRole[]; verified: boolean };

const Ctx = createContext<CurrentUser | null>(null);

export function UserProvider({ user, children }: { user: CurrentUser; children: ReactNode }) {
  return <Ctx.Provider value={user}>{children}</Ctx.Provider>;
}

export function useUser(): CurrentUser {
  const u = useContext(Ctx);
  if (!u) throw new Error('useUser must be used inside UserProvider');
  return u;
}

export function useRole(role: UserRole): boolean {
  const u = useUser();
  return u.roles.includes(role) || u.roles.includes('SUPER_ADMIN');
}
