'use client';
/**
 * FILE: src/app/error.tsx
 * PURPOSE: Global error boundary with retry.
 * TYPE: page
 * CALLED BY: Next.js on uncaught render errors (all segments without their own error.tsx)
 * CALLS: components/ui/display → EmptyState, components/ui/button
 * EXPORTS: default ErrorBoundary
 * CONTROL FLOW: error thrown → this renders → "Try again" → reset()
 * SIZE: small
 */
import { EmptyState } from '@/components/ui/display';
import { Button } from '@/components/ui/button';

export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-24">
      <EmptyState icon="error" title="Something went wrong" description="Please try again. If this keeps happening, check that the app's environment variables are configured."
        action={<Button onClick={reset} data-testid="error-retry-btn">Try again</Button>} />
    </div>
  );
}
