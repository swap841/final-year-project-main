import 'server-only';
/**
 * FILE: src/lib/fcm-admin.ts
 * PURPOSE: Server-side FCM sender using firebase-admin; initialised from FIREBASE_SERVICE_ACCOUNT_JSON (inline JSON or file path).
 * TYPE: lib
 * CALLED BY: lib/notify.ts → notify
 * CALLS: firebase-admin (app, messaging), lib/supabase/admin (fcm_tokens), lib/env
 * EXPORTS: sendPush(userId, {title, body, url}): sends to all user tokens, prunes invalid ones; isPushConfigured()
 * CONTROL FLOW: 1. lazy init admin app → 2. load tokens → 3. sendEachForMulticast → 4. delete tokens with invalid/unregistered errors
 * SIZE: small
 */
import { readFileSync } from 'fs';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { serverEnv } from '@/lib/env';
import { createAdminClient } from '@/lib/supabase/admin';

let app: App | null = null;

export function isPushConfigured(): boolean {
  return Boolean(serverEnv().FIREBASE_SERVICE_ACCOUNT_JSON);
}

function getApp(): App | null {
  if (app) return app;
  const raw = serverEnv().FIREBASE_SERVICE_ACCOUNT_JSON.trim();
  if (!raw) return null;
  const json = raw.startsWith('{') ? raw : readFileSync(raw, 'utf8');
  const sa = JSON.parse(json) as { project_id: string; client_email: string; private_key: string };
  app = getApps()[0] ?? initializeApp({
    credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key.replace(/\\n/g, '\n') }),
  });
  return app;
}

const INVALID = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument']);

export async function sendPush(userId: string, msg: { title: string; body: string; url: string }): Promise<void> {
  const a = getApp();
  if (!a) return;
  const db = createAdminClient();
  const { data } = await db.from('fcm_tokens').select('token').eq('user_id', userId);
  const tokens = (data ?? []).map((t: { token: string }) => t.token);
  if (tokens.length === 0) return;
  const res = await getMessaging(a).sendEachForMulticast({
    tokens,
    notification: { title: msg.title, body: msg.body },
    data: { url: msg.url },
    webpush: { fcmOptions: { link: msg.url } },
  });
  const dead = res.responses.map((r, i) => (!r.success && r.error && INVALID.has(r.error.code) ? tokens[i] : null)).filter(Boolean) as string[];
  if (dead.length) await db.from('fcm_tokens').delete().eq('user_id', userId).in('token', dead);
}
