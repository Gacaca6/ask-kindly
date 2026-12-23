// Works without a connection after the first visit. Fresh copy first, saved copy if the network is slow or gone.
const NAME = 'ask-kindly-4', FILES = ['./', 'style.css', 'app.js', 'model.js', 'read.js', 'words.js', 'places.js', 'sample.js', 'store.js', 'xlsx.js', 'check.js', 'practice.html', 'practice.js', 'manifest.webmanifest', 'fonts/sansita.woff2', 'fonts/atkinson-hyperlegible-next.woff2', 'pets/boss.jpg', 'pets/biscuit.jpg', 'pets/captain.jpg', 'pets/kopi.jpg', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('ask-kindly') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const saved = await caches.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(async r => { if (r.ok) (await caches.open(NAME)).put(e.request, r.clone()); return r; });
    if (!saved) return net;
    net.catch(() => {}); return Promise.race([net.catch(() => saved), new Promise(r => setTimeout(r, 2500, saved))]);
  })());
});
