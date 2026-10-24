/**
 * FILE: src/lib/fcm.ts
 * PURPOSE: Browser FCM flow — ask permission (after a user gesture), register service worker, get token, send to server.
 * TYPE: lib
 * CALLED BY: components/notifications/PushPrompt.tsx (button click), components/providers/PushProvider.tsx → listenForeground
 * CALLS: lib/firebase → getMessagingIfSupported, firebase/messaging getToken/onMessage, POST /api/fcm/register
 * EXPORTS: requestPermissionAndRegister(): Promise<'granted'|'denied'|'unsupported'>, listenForeground(cb): unsubscribe
 * CONTROL FLOW: 1. Notification.requestPermission → 2. register /firebase-messaging-sw.js → 3. getToken(vapid) → 4. POST /api/fcm/register → fcm_tokens upsert
 * SIZE: small
 */
import { getToken, onMessage } from 'firebase/messaging';
import { getMessagingIfSupported } from '@/lib/firebase';
import { publicEnv } from '@/lib/env';

export async function requestPermissionAndRegister(): Promise<'granted' | 'denied' | 'unsupported'> {
  const messaging = await getMessagingIfSupported();
  if (!messaging || !publicEnv.firebaseVapidKey || !('serviceWorker' in navigator)) return 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const token = await getToken(messaging, { vapidKey: publicEnv.firebaseVapidKey, serviceWorkerRegistration: registration });
  if (!token) return 'unsupported';
  const res = await fetch('/api/fcm/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, deviceInfo: navigator.userAgent.slice(0, 300) }),
  });
  return res.ok ? 'granted' : 'unsupported';
}

export async function listenForeground(cb: (msg: { title: string; body: string; url?: string }) => void): Promise<() => void> {
  const messaging = await getMessagingIfSupported();
  if (!messaging || typeof Notification === 'undefined' || Notification.permission !== 'granted') return () => undefined;
  return onMessage(messaging, (p) => cb({ title: p.notification?.title ?? 'AlumnLink', body: p.notification?.body ?? '', url: p.data?.url }));
}
