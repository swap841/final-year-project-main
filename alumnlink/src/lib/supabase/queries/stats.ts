/**
 * FILE: src/lib/supabase/queries/stats.ts
 * PURPOSE: Live public counts for the landing page via the public_stats() RPC (anon-callable, counts only).
 * TYPE: lib
 * CALLED BY: app/(public)/page.tsx, app/api/stats/route.ts
 * CALLS: lib/supabase/server → createAnonClient, DB function public.public_stats()
 * EXPORTS: getPublicStats(): Promise<PublicStats | null>
 * CONTROL FLOW: 1. anon client → 2. rpc('public_stats') → 3. return object, or null on error (error is logged — AL-03)
 * SIZE: small
 */
import { createAnonClient } from '@/lib/supabase/server';
import type { PublicStats } from '@/types/database';

export async function getPublicStats(): Promise<PublicStats | null> {
  try {
    const { data, error } = await createAnonClient().rpc('public_stats');
    if (error || !data) {
      console.error('[stats] public_stats RPC failed', error?.message ?? 'no data');
      return null;
    }
    return data as PublicStats;
  } catch (err) {
    console.error('[stats] public_stats threw', err instanceof Error ? err.message : String(err));
    return null;
  }
}
