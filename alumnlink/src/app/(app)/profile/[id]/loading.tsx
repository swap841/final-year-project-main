/**
 * FILE: src/app/(app)/profile/[id]/loading.tsx
 * PURPOSE: Skeleton for a profile (Phase 3) — shown while the server component waits for Supabase.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /profile/[id]
 * CALLS: components/ui/display → ListSkeleton
 * EXPORTS: default Loading
 */
import { ListSkeleton } from '@/components/ui/display';

export default function Loading() {
  return <ListSkeleton rows={6} />;
}
