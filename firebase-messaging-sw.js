/* アンカツ＋ Service Worker（PWA インストール + FCM プッシュ通知） */
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

try {
  firebase.initializeApp({
    apiKey: "AIzaSyC4HUWd4c5_fdgA-k34i1uthozfqYcRn9A",
    authDomain: "ankatsu-d4816.firebaseapp.com",
    projectId: "ankatsu-d4816",
    storageBucket: "ankatsu-d4816.firebasestorage.app",
    messagingSenderId: "1005813876395",
    appId: "1:1005813876395:web:29153748d2a99c6584d9ee"
  });
  var messaging = firebase.messaging();

  messaging.onBackgroundMessage(function (payload) {
    /* notification ペイロード付きは FCM が自動表示するので、二重表示を防ぐためここでは出さない */
    if (payload && payload.notification) return;
    var n = (payload && payload.notification) || {};
    var d = (payload && payload.data) || {};
    var title = n.title || d.title || 'アンカツ＋';
    var body  = n.body  || d.body  || '';
    var url   = d.url || d.click_action || (payload && payload.fcmOptions && payload.fcmOptions.link) || '/';
    self.registration.showNotification(title, {
      body: body,
      icon: '/web-app-manifest-192x192.png',
      badge: '/web-app-manifest-192x192.png',
      data: { url: url }
    });
  });
} catch (e) {
  /* FCM が未設定でも Service Worker 自体は生かす（インストール要件のため） */
}

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(url) === 0 && 'focus' in list[i]) return list[i].focus();
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});

/* インストール可能条件のため fetch ハンドラを登録（中身はネットワークへ素通し） */
self.addEventListener('fetch', function () {});

/* 更新をすぐ有効化（古いSWが残って二重表示になるのを防ぐ） */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) { event.waitUntil(self.clients.claim()); });
