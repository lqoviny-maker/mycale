const CACHE = 'mycale-v3';
const ASSETS = ['./', './index.html', './manifest.json', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const WAIT_MS = 4000; // サイトの返事がこれより遅いときは、保存済みの画面を出す

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

async function saved(req) {
  const c = await caches.open(CACHE);
  return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? c.match('./index.html') : undefined);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // 正常に取れたときだけ保存する（エラー画面で上書きしない）
  const net = fetch(req).then(async res => {
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      const c = await caches.open(CACHE);
      await c.put(req, copy).catch(() => {});
    }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const slow = new Promise(r => setTimeout(r, WAIT_MS, null));
    const res = await Promise.race([net.catch(() => null), slow]);
    if (res && res.ok) return res;
    return (await saved(req)) || res || net;
  })());
});
