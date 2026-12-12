// sw.js: service worker. Guarda los archivos al instalarse, para que la app abra sin conexión.
// ponytail: red primero; si con mala señal se pone lenta, pasar a caché primero con versión.
const CACHE = 'moneda-a-moneda';
const ARCHIVOS = ['./', 'app.js', 'calculos.js', 'vista.js', 'estilos.css', 'atkinson.woff2', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Con conexión: la respuesta de la red, y se actualiza la copia. Sin conexión: la copia guardada.
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(request);
      if (r.ok) e.waitUntil(cache.put(request.url.split('?')[0], r.clone()));
      return r;
    } catch (error) {
      const copia = await cache.match(request, { ignoreSearch: true });
      if (copia) return copia;
      throw error;
    }
  })());
});
