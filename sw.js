/* LUBI's Flashcards – service worker
   Network-first for pages, stale-while-revalidate for assets.
   Bump CACHE when the app shell changes in a way that must not wait one reload. */
const CACHE = 'lubi-flashcards-v18';

const SHELL = [
  './',
  './index.html',
  './editor.html',
  './manifest.json',
  './assets/core.js',
  './assets/lub.js',
  './assets/ui.js',
  './assets/styles.css',
  './assets/app.js',
  './assets/editor.js',
  './assets/languages.js',
  './assets/languages-it.js',
  './assets/languages-tr.js',
  './assets/mobile.js',
  './assets/zip.js',
  './assets/supabase-config.js',
  './assets/cloud.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/icon-180.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          return key === CACHE ? null : caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function cachePut(request, response) {
  if (!response || !response.ok) return response;
  const copy = response.clone();
  caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
  return response;
}

function networkFirst(request) {
  return fetch(request)
    .then(function (response) { return cachePut(request, response); })
    .catch(function () {
      return caches.match(request).then(function (cached) {
        if (cached) return cached;
        const path = new URL(request.url).pathname;
        const fallback = /editor\.html$/i.test(path) ? './editor.html' : './index.html';
        return caches.match(fallback);
      });
    });
}

function staleWhileRevalidate(request) {
  return caches.match(request).then(function (cached) {
    const network = fetch(request)
      .then(function (response) { return cachePut(request, response); })
      .catch(function () { return null; });
    if (cached) return cached;
    return network.then(function (response) {
      if (response) return response;
      // Offline und noch kein Eintrag fuer diese Version (?v=12):
      // dann die vorab gespeicherte Datei ohne Versions-Zusatz nehmen.
      return caches.match(request, { ignoreSearch: true });
    });
  });
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});
