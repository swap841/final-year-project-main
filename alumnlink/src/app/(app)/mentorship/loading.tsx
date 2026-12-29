/**
 * FILE: src/app/(app)/mentorship/loading.tsx
 * PURPOSE: Skeleton for the mentorship page (Phase 3) — shown while the server component waits for Supabase.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /mentorship
 * CALLS: components/ui/display → ListSkeleton
 * EXPORTS: default Loading
 */
import { ListSkeleton } from '@/components/ui/display';

export default function Loading() {
  return <ListSkeleton rows={6} />;
}
