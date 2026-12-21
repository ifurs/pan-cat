// Service worker: after one visit the game opens offline and can be added to the home screen.
// The game is one file (sounds and fonts are inside index.html), so this caches just the page,
// the manifest and the icons. Network first: online you always get the latest version and the
// copy is refreshed; offline you get the copy.
// Other games share this origin (ifurs.github.io, the arcade): this worker answers only requests
// under its own folder and deletes only caches whose name starts with "pan-cat-".
const CACHE = 'pan-cat-v1';
const CORE = [
  './',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-64.png',
];

// The game's folder (e.g. "/pan-cat/"); sw.js sits at its root.
const ROOT = new URL('./', self.location).pathname;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pan-cat-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Not ours: another origin, or another game's folder on this origin.
  if (url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Opening the game ("./", "./?from=home", "./index.html") is stored once, as "./".
    const start = url.pathname === ROOT || url.pathname === ROOT + 'index.html';
    const key = start ? './' : req;
    try {
      // 'no-cache' revalidates with the server, so the browser's HTTP cache can't hand us a stale page.
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) e.waitUntil(cache.put(key, res.clone()));
      return res;
    } catch {
      return (await cache.match(key, { ignoreSearch: start }))
        || new Response('Офлайн: Пиріжок ще не встиг зберегтися. Відкрий гру раз з інтернетом.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
  })());
});
