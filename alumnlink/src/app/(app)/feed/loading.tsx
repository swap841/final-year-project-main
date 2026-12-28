/**
 * FILE: src/app/(app)/feed/loading.tsx
 * PURPOSE: Feed skeleton — header + composer + three post cards, matching the real layout (no layout shift).
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /feed
 * CALLS: components/ui/display → Skeleton
 * EXPORTS: default Loading
 */
import { Skeleton } from '@/components/ui/display';

export default function Loading() {
  return (
    <div className="space-y-4" data-testid="feed-skeleton">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-24 w-full" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border border-outline-variant p-4">
          <div className="flex gap-3"><Skeleton className="h-10 w-10 rounded-[9999px]" /><Skeleton className="h-4 w-32" /></div>
          <Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}
