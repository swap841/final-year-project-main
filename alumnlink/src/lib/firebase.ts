/**
 * FILE: src/lib/firebase.ts
 * PURPOSE: Lazy browser Firebase app for FCM only (no analytics, no auth, no firestore).
 * TYPE: lib
 * CALLED BY: lib/fcm.ts → requestPermissionAndRegister, listenForeground
 * CALLS: firebase/app, firebase/messaging, lib/env → publicEnv.firebase
 * EXPORTS: getMessagingIfSupported(): Promise<Messaging | null>
 * CONTROL FLOW: 1. check config + browser support → 2. initializeApp once → 3. getMessaging
 * SIZE: small
 */
import { getApps, initializeApp } from 'firebase/app';
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging';
import { publicEnv } from '@/lib/env';

export async function getMessagingIfSupported(): Promise<Messaging | null> {
  if (typeof window === 'undefined' || !publicEnv.firebase.apiKey) return null;
  if (!(await isSupported())) return null;
  const app = getApps()[0] ?? initializeApp(publicEnv.firebase);
  return getMessaging(app);
}
