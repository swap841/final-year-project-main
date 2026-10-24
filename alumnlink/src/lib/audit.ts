import 'server-only';
/**
 * FILE: src/lib/audit.ts
 * PURPOSE: Append-only audit log writes (service role) for sensitive actions.
 * TYPE: lib
 * CALLED BY: app/api/invites/*, lib/actions/verification.ts, jobs.ts, events.ts, admin.ts, lib/payments/complete.ts, app/api/payments/manual-confirm
 * CALLS: lib/supabase/admin → createAdminClient → audit_logs insert
 * EXPORTS: audit(actorId, action, entity, entityId, meta)
 * CONTROL FLOW: 1. insert row → 2. errors logged, never thrown (must not break the main action)
 * SIZE: small
 */
import { createAdminClient } from '@/lib/supabase/admin';

export async function audit(actorId: string | null, action: string, entity: string, entityId: string | null, meta: Record<string, unknown> = {}): Promise<void> {
  const { error } = await createAdminClient().from('audit_logs').insert({ actor_id: actorId, action, entity, entity_id: entityId, meta });
  if (error) console.error('[audit]', error.message);
}
