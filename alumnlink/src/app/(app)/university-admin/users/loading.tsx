/**
 * FILE: src/app/(app)/university-admin/users/loading.tsx
 * PURPOSE: Skeleton for the university user list (Phase 3) — shown while the server component waits for Supabase.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /university-admin/users
 * CALLS: components/ui/display → ListSkeleton
 * EXPORTS: default Loading
 */
import { ListSkeleton } from '@/components/ui/display';

export default function Loading() {
  return <ListSkeleton rows={6} />;
}
