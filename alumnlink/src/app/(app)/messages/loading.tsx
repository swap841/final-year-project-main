/**
 * FILE: src/app/(app)/messages/loading.tsx
 * PURPOSE: Inbox skeleton — list of conversation rows while the server data loads.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for /messages
 * CALLS: components/ui/display → ListSkeleton
 * EXPORTS: default Loading
 */
import { ListSkeleton } from '@/components/ui/display';

export default function Loading() {
  return <ListSkeleton rows={8} />;
}
