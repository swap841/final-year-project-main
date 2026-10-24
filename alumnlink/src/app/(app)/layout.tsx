/**
 * FILE: src/app/(app)/layout.tsx
 * PURPOSE: Wraps every authenticated route in the AppShell (sidebar, top bar, mobile nav).
 * TYPE: layout
 * CALLED BY: Next.js for all routes under app/(app)
 * CALLS: components/layout/AppShell
 * EXPORTS: default AppLayout, dynamic
 * CONTROL FLOW: request → middleware already authenticated → AppShell loads session → children
 * SIZE: small
 */
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';

export const dynamic = 'force-dynamic';

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
