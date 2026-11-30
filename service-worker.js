const CACHE_NAME = 'tradicion-salta-pwa-v2';
const APP_SHELL = [
  './',
  './index.html',
  './admin.html',
  './styles.css',
  './config.js',
  './app.js',
  './guest.js',
  './admin.js',
  './pwa.js',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('tradicion-salta-pwa-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  // Only cache app files. Data, credentials and requests stay out of Cache Storage.
  const knownAsset = APP_SHELL.some(path => new URL(path, self.registration.scope).href === request.url);
  if (!knownAsset) return;

  if (request.mode === 'navigate' || request.url === new URL('./config.js', self.registration.scope).href) {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(request);
      return cached || Response.error();
    }));
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  })));
});
