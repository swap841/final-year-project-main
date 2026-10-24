/**
 * FILE: src/app/not-found.tsx
 * PURPOSE: Global 404 page.
 * TYPE: page
 * CALLED BY: Next.js (notFound() calls and unknown routes)
 * CALLS: components/ui/display → EmptyState, components/ui/button
 * EXPORTS: default NotFound
 * CONTROL FLOW: render message + home link
 * SIZE: small
 */
import Link from 'next/link';
import { EmptyState } from '@/components/ui/display';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24">
      <EmptyState icon="travel_explore" title="Page not found" description="The page you're looking for doesn't exist or you don't have access."
        action={<Link href="/" className={buttonVariants()} data-testid="notfound-home-link">Go home</Link>} />
    </div>
  );
}
