/**
 * FILE: src/lib/fcm.ts
 * PURPOSE: Browser FCM flow — ask permission (after a user gesture), register service worker, get token, send to server.
 * TYPE: lib
 * CALLED BY: components/notifications/PushPrompt.tsx (button click), components/providers/PushProvider.tsx (silent refresh)
 * CALLS: lib/firebase → getMessagingIfSupported, firebase/messaging getToken/onMessage, POST /api/fcm/register
 * EXPORTS: requestPermissionAndRegister(), ensurePushToken(), listenForeground(cb)
 * CONTROL FLOW: 1. Notification.requestPermission → 2. register SW (with Firebase config) → 3. getToken(vapid) → 4. POST /api/fcm/register
 * SIZE: small
 */
import { getToken, onMessage, type Messaging } from 'firebase/messaging';
import { getMessagingIfSupported } from '@/lib/firebase';
import { publicEnv } from '@/lib/env';

type Result = 'granted' | 'denied' | 'unsupported';

let inFlight: Promise<Result> | null = null;

/**
 * The service worker is static, so its Firebase config is passed as query params at registration time.
 * That keeps the SW on the same project as NEXT_PUBLIC_FIREBASE_* (and lets a redeploy update the config).
 */
function swUrl(): string {
  const f = publicEnv.firebase;
  const q = new URLSearchParams({
    apiKey: f.apiKey,
    authDomain: f.authDomain,
    projectId: f.projectId,
    storageBucket: f.storageBucket,
    messagingSenderId: f.messagingSenderId,
    appId: f.appId,
  });
  return `/firebase-messaging-sw.js?${q.toString()}`;
}

async function register(): Promise<Result> {
  if (!publicEnv.firebaseVapidKey || !('serviceWorker' in navigator) || typeof Notification === 'undefined') return 'unsupported';
  // Ask first: iOS Safari only shows the prompt while the click's user activation is still alive,
  // and the dynamic `import()` inside getMessagingIfSupported() is enough to lose it.
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';
  const messaging = await getMessagingIfSupported();
  if (!messaging) return 'unsupported';
  const registration = await navigator.serviceWorker.register(swUrl(), { scope: '/', updateViaCache: 'none' });
  // getToken() subscribes via pushManager, which throws on a worker that is still installing.
  // The very first click on a fresh browser hits exactly that; the second click worked only
  // because the worker had finished activating in the meantime.
  await activated(registration);
  const token = await tokenFor(messaging, registration);
  if (!token) return 'unsupported';
  const res = await fetch('/api/fcm/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, deviceInfo: navigator.userAgent.slice(0, 300) }),
  });
  return res.ok ? 'granted' : 'unsupported';
}

/** The push service can reject the first subscribe right after install/permission grant; a couple of retries cover it. */
async function tokenFor(messaging: Messaging, registration: ServiceWorkerRegistration): Promise<string> {
  const opts = { vapidKey: publicEnv.firebaseVapidKey, serviceWorkerRegistration: registration };
  let last: unknown;
  for (const wait of [0, 1200, 3000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      return await getToken(messaging, opts);
    } catch (err) {
      last = err;
      console.error('[push] getToken failed', err);
    }
  }
  throw last;
}

/** Resolves once the worker is activated. Bounded, so a blocked install cannot hang the button forever. */function activated(reg: ServiceWorkerRegistration): Promise<void> {
  const worker = reg.active ?? reg.waiting ?? reg.installing;
  if (!worker || worker.state === 'activated') return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      worker.removeEventListener('statechange', check);
      resolve();
    };
    const check = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') finish();
    };
    worker.addEventListener('statechange', check);
    check();
    setTimeout(finish, 10_000);
  });
}

/** Deduped so React StrictMode / double mounts do not register the SW or upsert the token twice. */
export function requestPermissionAndRegister(): Promise<Result> {
  if (!inFlight) inFlight = register().finally(() => { inFlight = null; });
  return inFlight;
}

/**
 * Re-registers quietly when the browser already granted permission. This recovers from a pruned token
 * (e.g. FCM marked it unregistered) without asking the user to press "Enable" again.
 */
export async function ensurePushToken(): Promise<void> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    await requestPermissionAndRegister();
  } catch {
    // Unsupported browser / offline: nothing to do.
  }
}

export async function listenForeground(cb: (msg: { title: string; body: string; url?: string }) => void): Promise<() => void> {
  const messaging = await getMessagingIfSupported();
  if (!messaging || typeof Notification === 'undefined' || Notification.permission !== 'granted') return () => undefined;
  return onMessage(messaging, (p) => cb({
    title: p.notification?.title ?? p.data?.title ?? 'AlumnLink',
    body: p.notification?.body ?? p.data?.body ?? '',
    url: p.data?.url,
  }));
}
