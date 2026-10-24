/**
 * FILE: src/app/(app)/loading.tsx
 * PURPOSE: Default skeleton for every authenticated page while server data loads.
 * TYPE: page
 * CALLED BY: Next.js Suspense boundary for app/(app)/**
 * CALLS: components/ui/display → ListSkeleton
 * EXPORTS: default Loading
 * CONTROL FLOW: shown until the page's server component resolves
 * SIZE: small
 */
import { ListSkeleton } from '@/components/ui/display';

export default function Loading() {
  return <ListSkeleton rows={6} />;
}
