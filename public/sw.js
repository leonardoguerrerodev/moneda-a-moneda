// sw.js: service worker. Guarda los archivos al instalarse, para que la app abra sin conexión.
const CACHE = 'moneda-a-moneda';
const ARCHIVOS = ['./', 'app.js', 'calculos.js', 'copia.js', 'vista.js', 'estilos.css', 'atkinson.woff2', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Primero la red, y se actualiza la copia. Sin conexión, o si la red no responde en 2 segundos, la copia guardada.
// Si un archivo ya se demoró, los demás van directo a la copia: se espera una sola vez y no se mezclan versiones.
const ESPERA = 2000;
let lenta = 0; // cuándo fue la última demora
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const red = fetch(request);
  e.waitUntil(red.then(async r => { if (r.ok) { const copia = r.clone(); await (await caches.open(CACHE)).put(request.url.split('?')[0], copia); } }).catch(() => {}));
  e.respondWith((async () => {
    const espera = Date.now() - lenta < 10000 ? 0 : ESPERA;
    const r = await Promise.race([red.catch(() => null), new Promise(listo => setTimeout(listo, espera, 'tarde'))]);
    if (r === 'tarde' && espera) lenta = Date.now();
    return r && r !== 'tarde' ? r : await caches.match(request, { ignoreSearch: true }) ?? red;
  })());
});
