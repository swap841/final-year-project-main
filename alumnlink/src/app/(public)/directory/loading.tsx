/**
 * FILE: src/app/(public)/directory/loading.tsx
 * PURPOSE: Directory skeleton — filter bar + a 3-column grid of member cards while the search re-renders.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /directory
 * CALLS: components/ui/display → Skeleton
 * EXPORTS: default Loading
 */
import { Skeleton } from '@/components/ui/display';

export default function Loading() {
  return (
    <div className="mx-auto max-w-content px-4 py-10 md:px-8" data-testid="directory-skeleton">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="mt-4 h-10 w-full max-w-md" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}
      </div>
    </div>
  );
}
