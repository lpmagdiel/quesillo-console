// Quesillo Console service worker, filled in by vite.config.ts at build time.
// Precaches the whole console so it opens and plays without a connection.
const CACHE = 'quesillo-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k.startsWith('quesillo-') && k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    const url = new URL(req.url);
    if (req.method !== 'GET' || url.origin !== location.origin) return;
    // the admin dashboard and its data are never cached (nor saved as the console's page)
    if (/^\/(admin|api)(\/|$)/.test(url.pathname)) return;
    // pages (also ?juego=... or ?movil): network first, the cached console when offline
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(CACHE).then((c) => c.put('./', copy));
                    return res;
                })
                .catch(() => caches.match('./', { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
        );
        return;
    }
    // everything else: from the cache, or the network (and kept for next time)
    event.respondWith(
        caches.match(req, { ignoreSearch: true }).then(
            (hit) =>
                hit ||
                fetch(req).then((res) => {
                    if (res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE).then((c) => c.put(req, copy));
                    }
                    return res;
                }),
        ),
    );
});
