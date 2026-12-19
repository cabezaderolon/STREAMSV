const CACHE_NAME = 'streamsv-v18';
const ASSETS = ['./', './index.html', './catalog.json', './covers.js'];

self.addEventListener('install', (event) => {
  // Cada archivo se guarda por separado: si uno falta, los demás se instalan igual.
  // Ya no se llama a skipWaiting() aquí: así la web muestra "Nueva versión disponible"
  // y no se recarga sola mientras alguien está viendo un capítulo.
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(ASSETS.map((asset) => cache.add(asset).catch(() => {})))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = event.request.url;
  const isDocOrCatalog =
    event.request.mode === 'navigate' ||
    url.endsWith('/catalog.json') ||
    url.endsWith('/covers.js') ||
    url.endsWith('/index.html');

  if (isDocOrCatalog) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
