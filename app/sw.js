// Works without a connection after the first visit. Fresh copy first, saved copy if the network is slow or gone.
const NAME = 'ask-kindly-6', NEEDED = ['./', 'style.css', 'app.js', 'model.js', 'read.js', 'words.js', 'places.js', 'sample.js', 'store.js', 'xlsx.js', 'check.js', 'practice.html', 'practice.js'];
const NICE = ['manifest.webmanifest', 'fonts/sansita.woff2', 'fonts/atkinson-hyperlegible-next.woff2', 'pets/boss.jpg', 'pets/biscuit.jpg', 'pets/captain.jpg', 'pets/kopi.jpg', 'icon-192.png'];
// On a poor connection each file gets three tries, and a missing photo or font does not stop the app from working offline.
async function keep(c, f, tries = 3) { for (let i = 1; ; i++) try { return await c.add(new Request(f, { signal: AbortSignal.timeout(20000) })); } catch (e) { if (i === tries) throw e; await new Promise(r => setTimeout(r, 700 * i)); } }
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(async c => { const nice = Promise.allSettled(NICE.map(f => keep(c, f, 2))); await Promise.all(NEEDED.map(f => keep(c, f))); await nice; }).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('ask-kindly') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const saved = await caches.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(async r => { if (r.ok) (await caches.open(NAME)).put(e.request, r.clone()); return r; });
    if (!saved) return net;
    net.catch(() => {}); return Promise.race([net.catch(() => saved), new Promise(r => setTimeout(r, 2500, saved))]);
  })());
});
