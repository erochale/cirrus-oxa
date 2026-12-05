// Guarda la aplicación para abrirla sin conexión. Los datos en vivo nunca se interceptan.
const PREFIX = 'cirrus-oxa-';
const CACHE = `${PREFIX}v2`;

// Se descarga todo desde la primera visita para que abra sin conexión.
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then(async (cache) => {
    const page = await fetch('./', { cache: 'reload' });
    const html = await page.clone().text();
    const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
    await cache.put('./', page);
    await cache.addAll(assets);
  }).then(() => self.skipWaiting())
));
// Solo se borran cachés propias: github.io comparte origen entre proyectos.
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreVary: true }).then((hit) => hit || caches.match('./')))
  );
});
