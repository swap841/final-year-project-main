/**
 * FILE: src/lib/supabase/queries/stats.ts
 * PURPOSE: Live public counts for the landing page via the public_stats() RPC (anon-callable, counts only).
 * TYPE: lib
 * CALLED BY: app/(public)/page.tsx, app/api/stats/route.ts
 * CALLS: lib/supabase/server → createAnonClient, DB function public.public_stats()
 * EXPORTS: getPublicStats(): Promise<PublicStats | null>
 * CONTROL FLOW: 1. anon client → 2. rpc('public_stats') → 3. return object or null on any error (UI shows "—")
 * SIZE: small
 */
import { createAnonClient } from '@/lib/supabase/server';
import type { PublicStats } from '@/types/database';

export async function getPublicStats(): Promise<PublicStats | null> {
  try {
    const { data, error } = await createAnonClient().rpc('public_stats');
    if (error || !data) return null;
    return data as PublicStats;
  } catch {
    return null;
  }
}
