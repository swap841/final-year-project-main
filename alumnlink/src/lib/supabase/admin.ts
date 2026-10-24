import 'server-only';
/**
 * FILE: src/lib/supabase/admin.ts
 * PURPOSE: Service-role Supabase client (bypasses RLS). Server-only; use ONLY after lib/permissions checks.
 * TYPE: lib
 * CALLED BY: lib/notify.ts, lib/audit.ts, lib/actions/*, app/api/invites/*, app/api/payments/*, app/api/fcm/register, admin stats pages
 * CALLS: @supabase/supabase-js → createClient, lib/env
 * EXPORTS: createAdminClient(): SupabaseClient
 * CONTROL FLOW: 1. lazily build singleton with SUPABASE_SERVICE_ROLE_KEY → 2. reuse
 * SIZE: small
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { publicEnv, requireEnv, serverEnv } from '@/lib/env';

let admin: SupabaseClient | null = null;

export function createAdminClient(): SupabaseClient {
  if (!admin) {
    admin = createClient(
      requireEnv(publicEnv.supabaseUrl, 'NEXT_PUBLIC_SUPABASE_URL'),
      requireEnv(serverEnv().SUPABASE_SERVICE_ROLE_KEY, 'SUPABASE_SERVICE_ROLE_KEY'),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return admin;
}
