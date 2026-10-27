/**
 * FILE: public/firebase-messaging-sw.js
 * PURPOSE: FCM background service worker — shows push notifications and opens data.url on click.
 * TYPE: config
 * CALLED BY: lib/fcm.ts → navigator.serviceWorker.register('/firebase-messaging-sw.js?apiKey=…')
 * CALLS: Firebase compat scripts (gstatic), messaging.onBackgroundMessage
 * EXPORTS: none
 * CONTROL FLOW: 1. push arrives → 2. onBackgroundMessage → showNotification → 3. notificationclick → open url
 * SIZE: small
 * NOTE: Firebase web config is public by design. Config comes from query params (see lib/fcm.ts) so the SW
 *       always matches NEXT_PUBLIC_FIREBASE_*; the literals below are only a fallback.
 */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

var params = new URL(self.location.href).searchParams;
function cfg(key, fallback) {
  return params.get(key) || fallback;
}

firebase.initializeApp({
  apiKey: cfg('apiKey', 'AIzaSyB9idHgy1Wuz5cVNCDpfZqRwFLacoOIAGg'),
  authDomain: cfg('authDomain', 'alumni-data-26c5f.firebaseapp.com'),
  projectId: cfg('projectId', 'alumni-data-26c5f'),
  storageBucket: cfg('storageBucket', 'alumni-data-26c5f.firebasestorage.app'),
  messagingSenderId: cfg('messagingSenderId', '689055753817'),
  appId: cfg('appId', '1:689055753817:web:bb80bc6d77a9ae50d23348'),
});

var messaging = firebase.messaging();

// Activate a new worker immediately so a config/payload change does not wait for every tab to close.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) { event.waitUntil(self.clients.claim()); });

messaging.onBackgroundMessage(function (payload) {
  // The server sends data-only messages, so this handler always renders the notification.
  // If a legacy message still carries a notification payload, the SDK displays it (avoid duplicates).
  if (payload.notification) return;
  var d = payload.data || {};
  self.registration.showNotification(d.title || 'AlumnLink', {
    body: d.body || '',
    icon: '/icon-192.png',
    data: { url: d.url || '/notifications' },
  });
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data || {};
  var url = data.url || (data.FCM_MSG && data.FCM_MSG.data && data.FCM_MSG.data.url) || '/notifications';
  var target = new URL(url, self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(clients.openWindow(target.href));
});
