const CACHE_NAME = 'rettilomma-handverker-v1';

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  // Network-first. Lar Supabase/API-kall fungere normalt, men gjør appen installerbar som PWA.
});
