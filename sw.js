// マイカレ Service Worker
// 通信できるときは、いつも最新のファイルを使う。オフラインのときは、保存しておいたファイルで開く。
// 直して出すときは、ここの CACHE の番号と、index.html の ?v= を一緒に上げる。
const CACHE = 'mycale-v19';
const FILES = [
  './',
  './index.html',
  './app.js',
  './style.css',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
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

// 読みこみ：まず通信。電波が弱くて4秒返ってこないときや、オフラインのときは、保存しておいたファイルを使う
self.addEventListener('fetch', (e) => {
  const req = e.request,
    u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  const page = req.mode === 'navigate';
  const net = fetch(page ? new Request(u.href, { cache: 'no-cache' }) : req);
  // 先に保存ファイルで返したあとも、届いた新しいファイルは次のために保存する
  const saved = net
    .then(async (res) => {
      if (res.ok) {
        const copy = res.clone();
        await (await caches.open(CACHE)).put(req, copy);
      }
    })
    .catch(() => {});
  e.waitUntil(saved);
  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE),
        exact = await c.match(req); // 同じ版（?v= まで同じ）のファイル
      try {
        return (
          (await (exact ? Promise.race([net, new Promise((ok) => setTimeout(ok, 4000))]) : net)) || exact
        );
      } catch (err) {
        return (
          exact ||
          (await c.match(req, { ignoreSearch: true })) ||
          (page ? await c.match('./index.html') : null) ||
          Response.error()
        );
      }
    })()
  );
});

// ===== 予定の通知 =====
// 届いた通知は暗号化されているので、この端末の鍵で元の文にもどしてから表示する
const unb64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pushKey = () =>
  new Promise((ok, ng) => {
    const q = indexedDB.open('mycale-push', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('k');
    q.onerror = () => ng(q.error);
    q.onsuccess = () => {
      const g = q.result.transaction('k').objectStore('k').get('aes');
      g.onsuccess = () => {
        q.result.close();
        ok(g.result);
      };
      g.onerror = () => ng(g.error);
    };
  });
self.addEventListener('push', (e) => {
  e.waitUntil(
    (async () => {
      let m = { t: '予定があります', b: 'マイカレを開いて確認してください' };
      try {
        const p = e.data.json(),
          d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p.iv) }, await pushKey(), unb64(p.c));
        m = JSON.parse(new TextDecoder().decode(d));
      } catch (err) {}
      // 読めなかったときも、必ず何か表示する（表示しないとiPhoneに通知を止められる）
      await self.registration.showNotification(m.t, {
        body: m.b,
        icon: './icon-192.png',
        tag: 'mycale-' + (m.g || 'plan'),
      });
    })()
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((w) => {
      const c = w.find((x) => x.url.startsWith(self.registration.scope));
      return c ? c.focus() : self.clients.openWindow('./');
    })
  );
});
