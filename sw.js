// マイカレ Service Worker：通信できるときは常に最新版、オフライン時は保存済みの画面を表示
const CACHE = 'mykale-holiday-v1';
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(
    ['./', './index.html', './manifest.json', './apple-touch-icon.png'].map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))
  )));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(e.request.mode === 'navigate' ? new Request(u.href, { cache: 'no-cache' }) : e.request);
      if (res.ok) c.put(e.request, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('./index.html') : null);
      return hit || Response.error();
    }
  })());
});
