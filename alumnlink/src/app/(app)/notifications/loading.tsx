/**
 * FILE: src/app/(app)/notifications/loading.tsx
 * PURPOSE: Notifications skeleton while the server data loads.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /notifications
 * CALLS: components/ui/display → ListSkeleton
 * EXPORTS: default Loading
 */
import { ListSkeleton } from '@/components/ui/display';

export default function Loading() {
  return <ListSkeleton rows={6} />;
}
