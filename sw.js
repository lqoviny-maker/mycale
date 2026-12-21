// マイカレ Service Worker
// 通信できるときは、いつも最新のファイルを使う。オフラインのときは、保存しておいたファイルで開く。
// ファイルを増やしたり名前を変えたりしたら、FILES と CACHE の名前（v2 → v3）を直す。
const CACHE = 'mycale-v2';
const FILES = [
  './',
  './index.html',
  './app.js',
  './style.css',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
];

// 入れたとき：ファイルを保存しておく（無いファイルは飛ばす）
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => Promise.all(FILES.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
  );
});

// 新しい版になったとき：古い版の保存を消す（マイカレのものだけ。予定などのデータは別の場所なので消えない）
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE && /^my[ck]ale-/.test(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE);
      try {
        const res = await fetch(
          e.request.mode === 'navigate' ? new Request(u.href, { cache: 'no-cache' }) : e.request
        );
        if (res.ok) c.put(e.request, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        const hit =
          (await c.match(e.request, { ignoreSearch: true })) ||
          (e.request.mode === 'navigate' ? await c.match('./index.html') : null);
        return hit || Response.error();
      }
    })()
  );
});
