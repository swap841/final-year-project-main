/**
 * FILE: public/firebase-messaging-sw.js
 * PURPOSE: FCM background service worker — shows push notifications and opens data.url on click.
 * TYPE: config
 * CALLED BY: lib/fcm.ts → navigator.serviceWorker.register('/firebase-messaging-sw.js')
 * CALLS: Firebase compat scripts (gstatic), messaging.onBackgroundMessage
 * EXPORTS: none
 * CONTROL FLOW: 1. push arrives → 2. onBackgroundMessage → showNotification → 3. notificationclick → open url
 * SIZE: small
 * NOTE: Firebase web config is public by design.
 */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyB9idHgy1Wuz5cVNCDpfZqRwFLacoOIAGg',
  authDomain: 'alumni-data-26c5f.firebaseapp.com',
  projectId: 'alumni-data-26c5f',
  storageBucket: 'alumni-data-26c5f.firebasestorage.app',
  messagingSenderId: '689055753817',
  appId: '1:689055753817:web:bb80bc6d77a9ae50d23348',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return; // FCM auto-displays notification payloads
  const title = (payload.data && payload.data.title) || 'AlumnLink';
  self.registration.showNotification(title, {
    body: (payload.data && payload.data.body) || '',
    icon: '/icon.svg',
    data: { url: (payload.data && payload.data.url) || '/notifications' },
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || (event.notification.data && event.notification.data.FCM_MSG && event.notification.data.FCM_MSG.data && event.notification.data.FCM_MSG.data.url) || '/notifications';
  const target = new URL(url, self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(clients.openWindow(target.href));
});
