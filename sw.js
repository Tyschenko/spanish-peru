/* Offline-first: всё приложение и курс кладём в кэш при первой установке.
   Стратегия — cache-first, с тихим обновлением в фоне. */

const VERSION = 'ruta-peru-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/store.js',
  './js/engine.js',
  './js/audio.js',
  './data/course.json',
  './fonts/fonts.css',
  './fonts/manrope-400-800-cyrillic.woff2',
  './fonts/manrope-400-800-latin.woff2',
  './fonts/manrope-400-800-latin-ext.woff2',
  './fonts/unbounded-800-cyrillic.woff2',
  './fonts/unbounded-800-latin.woff2',
  './fonts/unbounded-800-latin-ext.woff2',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(new Request(a, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) {
        // тихо обновляем копию, если сеть есть
        fetch(req)
          .then((res) => res.ok && caches.open(VERSION).then((c) => c.put(req, res.clone())))
          .catch(() => {});
        return hit;
      }
      return fetch(req)
        .then((res) => {
          if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() =>
          req.mode === 'navigate' ? caches.match('./index.html') : new Response('', { status: 504 })
        );
    })
  );
});
