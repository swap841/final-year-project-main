/**
 * FILE: src/lib/fcm-admin.ts
 * PURPOSE: Server-side FCM sender using firebase-admin; initialised from FIREBASE_SERVICE_ACCOUNT_JSON (inline JSON or file path).
 * TYPE: lib
 * CALLED BY: lib/notify.ts → notify
 * CALLS: firebase-admin (app, messaging), lib/supabase/admin (fcm_tokens), lib/env
 * EXPORTS: sendPush(userId, {title, body, url}): sends to all user tokens, prunes dead ones; isPushConfigured()
 * CONTROL FLOW: 1. lazy init admin app → 2. load tokens → 3. sendEachForMulticast (data-only) → 4. delete unregistered tokens
 * SIZE: small
 * NOTE: Data-only payloads are intentional — public/firebase-messaging-sw.js renders the notification, so a
 *       relative url is valid and no duplicate notification is shown by the FCM SDK.
 */
import 'server-only';
import { readFileSync } from 'fs';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { serverEnv } from '@/lib/env';
import { withTimeout } from '@/lib/timeout';
import { createAdminClient } from '@/lib/supabase/admin';

let app: App | null = null;
let warned = false;

export function isPushConfigured(): boolean {
  return Boolean(serverEnv().FIREBASE_SERVICE_ACCOUNT_JSON);
}

function getApp(): App | null {
  if (app) return app;
  const raw = serverEnv().FIREBASE_SERVICE_ACCOUNT_JSON.trim();
  if (!raw) {
    if (!warned) {
      warned = true;
      console.error('[fcm] FIREBASE_SERVICE_ACCOUNT_JSON is empty — push notifications are disabled.');
    }
    return null;
  }
  try {
    const json = raw.startsWith('{') ? raw : readFileSync(raw, 'utf8');
    const sa = JSON.parse(json) as { project_id: string; client_email: string; private_key: string };
    app = getApps()[0] ?? initializeApp({
      credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key.replace(/\\n/g, '\n') }),
    });
    return app;
  } catch (err) {
    console.error('[fcm] FIREBASE_SERVICE_ACCOUNT_JSON is invalid (must be inline JSON on Vercel, or a path locally):', err instanceof Error ? err.message : err);
    return null;
  }
}

// Only these mean the token is permanently dead. `invalid-argument` is NOT token death (it can be a bad payload).
const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);

export async function sendPush(userId: string, msg: { title: string; body: string; url: string }): Promise<void> {
  const a = getApp();
  if (!a) return;
  try {
    const db = createAdminClient();
    const { data } = await db.from('fcm_tokens').select('token').eq('user_id', userId);
    const tokens = (data ?? []).map((t: { token: string }) => t.token);
    if (tokens.length === 0) return;
    const res = await withTimeout(getMessaging(a).sendEachForMulticast({
      tokens,
      data: { title: msg.title, body: msg.body, url: msg.url },
      webpush: { headers: { Urgency: 'high', TTL: '86400' } },
    }), 8000, 'fcm send');
    if (res.failureCount > 0) {
      const first = res.responses.find((r) => !r.success)?.error;
      console.error(`[fcm] ${res.failureCount}/${tokens.length} push(es) failed for user ${userId}: ${first?.code ?? 'unknown'} ${first?.message ?? ''}`);
    }
    const dead = res.responses.map((r, i) => (!r.success && r.error && DEAD.has(r.error.code) ? tokens[i] : null)).filter(Boolean) as string[];
    if (dead.length) await db.from('fcm_tokens').delete().eq('user_id', userId).in('token', dead);
  } catch (err) {
    console.error('[fcm] send failed:', err instanceof Error ? err.message : err);
  }
}
