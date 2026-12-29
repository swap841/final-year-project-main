'use client';
/**
 * FILE: src/app/(app)/error.tsx
 * PURPOSE: Error boundary inside the app shell (Phase 3) — the sidebar and top bar stay, the page offers a retry.
 * TYPE: page
 * CALLED BY: Next.js on an uncaught error in any (app) route
 * CALLS: components/ui/display → EmptyState, components/ui/button
 * EXPORTS: default AppErrorBoundary
 * CONTROL FLOW: error thrown → renders inside AppShell → "Try again" → reset()
 */
import { EmptyState } from '@/components/ui/display';
import { Button } from '@/components/ui/button';

export default function AppErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState
      icon="error"
      title="This page failed to load"
      description="Your session is still active. Try again — if it keeps happening, sign out and back in."
      action={<Button onClick={reset} data-testid="app-error-retry-btn">Try again</Button>}
    />
  );
}
