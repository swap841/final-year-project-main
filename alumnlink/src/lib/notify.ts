import 'server-only';
/**
 * FILE: src/lib/notify.ts
 * PURPOSE: Single entry point for notifications — inserts a notifications row (service role) and sends an FCM push.
 * TYPE: lib
 * CALLED BY: lib/actions/verification.ts, connections.ts, jobs.ts, events.ts, messages.ts, lib/payments/complete.ts
 * CALLS: lib/supabase/admin → createAdminClient, lib/fcm-admin → sendPush
 * EXPORTS: notify(userId, type, payload, {push})
 * CONTROL FLOW: 1. insert notifications → realtime → NotificationBell updates 2. sendPush → FCM → service worker / foreground toast
 * SIZE: small
 */
import { createAdminClient } from '@/lib/supabase/admin';
import { sendPush } from '@/lib/fcm-admin';

export type NotifyPayload = { title: string; body: string; url: string };

export async function notify(userId: string, type: string, payload: NotifyPayload, opts: { push?: boolean } = { push: true }): Promise<void> {
  try {
    await createAdminClient().from('notifications').insert({ user_id: userId, type, payload });
    if (opts.push !== false) await sendPush(userId, payload);
  } catch (err) {
    console.error('[notify]', err instanceof Error ? err.message : 'failed');
  }
}
