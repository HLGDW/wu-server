// Never cache an API reply, a reader's input, search parameters or large downloads.
// Network always wins. Keep the last public copy only for an interrupted connection.
const CACHE = 'hlgdw-public-v2-current-1';
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith('hlgdw-public-') && name !== CACHE) await caches.delete(name);
  }
  await self.clients.claim();
})()));
function isPublic(url) {
  return url.origin === self.location.origin && !url.search && !url.pathname.startsWith('/assets/v2/posters/prints/') &&
    /^\/(?:index\.html|(?:js|css|assets|data)\/[\w./-]+|[\w-]+\.(?:jpg|png|webp|svg)|model-notes\.json)?$/.test(url.pathname);
}

async function keep(cache, request, response) {
  if (response.redirected || response.status !== 200 ||
      /(?:no-store|private)/i.test(response.headers.get('Cache-Control') || '')) return;
  const copy = response.clone();
  const target = cache || await caches.open(CACHE);
  // Navigation requests can include a private fragment even on a public page.
  const path = new URL(typeof request === 'string' ? request : request.url, self.location.origin).pathname;
  await target.put(path, copy);
}

self.addEventListener('message', event => {
  if (event.data?.type !== 'visited' || !Array.isArray(event.data.urls)) return;
  const paths = new Set();
  for (const href of event.data.urls.slice(0, 160)) {
    if (typeof href !== 'string' || !href.startsWith(self.location.origin + '/')) continue;
    const url = new URL(href);
    if (isPublic(url)) paths.add(url.pathname);
  }
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const pending = [...paths];
    async function prime() {
      while (pending.length) {
        const path = pending.shift();
        try {
          if (await cache.match(path)) continue;
          const response = await fetch(path, { cache: 'force-cache', credentials: 'omit' });
          await keep(cache, path, response);
        } catch { /* The network may already be unavailable. */ }
      }
    }
    await Promise.all([prime(), prime(), prime()]);
  })().catch(() => {}));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('Range') || req.headers.has('Authorization') ||
      !isPublic(new URL(req.url))) return;
  const network = fetch(req);
  event.waitUntil(network.then(response => keep(null, req, response)).catch(() => {}));
  event.respondWith(network.catch(async error => {
    const saved = await caches.match(req, { cacheName: CACHE });
    if (saved) return saved;
    throw error;
  }));
});
