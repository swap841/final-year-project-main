/**
 * FILE: src/app/(app)/faculty/verification-queue/loading.tsx
 * PURPOSE: Skeleton for the verification queue (Phase 3) — shown while the server component waits for Supabase.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /faculty/verification-queue
 * CALLS: components/ui/display → ListSkeleton
 * EXPORTS: default Loading
 */
import { ListSkeleton } from '@/components/ui/display';

export default function Loading() {
  return <ListSkeleton rows={6} />;
}
