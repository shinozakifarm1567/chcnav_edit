/* 圃場ライン管理 PWA サービスワーカー
   - アプリ本体：オフラインでも開けるように保存（更新があれば次回起動時に反映）
   - 航空写真（地理院タイル）：一度見た場所は圏外でも表示できるように保存（上限あり）
   - 筆ポリゴン（同梱の馬門町・高山町・越名町）：最初に保存 */
const VERSION = 'v19';
const APP = 'app-' + VERSION;
const TILES = 'tiles-v1';
const FONTS = 'fonts-v1';
const TILE_MAX = 3000;
const SHELL = [
  './', './index.html', './manifest.webmanifest', './jszip.min.js', './turf.min.js', './flatgeobuf-geojson.min.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  // 筆ポリゴン（佐野市 馬門町・高山町・越名町）
  './fude-data.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('app-') && k !== APP).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

async function trim(name, max) {
  const c = await caches.open(name);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 航空写真タイル：保存済みを優先
  if (url.hostname === 'cyberjapandata.gsi.go.jp') {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); trim(TILES, TILE_MAX); }
        return res;
      } catch (err) { return new Response('', { status: 504 }); }
    }));
    return;
  }

  // Google Fonts：保存済みを優先
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); c.put(req, res.clone()); return res; }
      catch (err) { return new Response('', { status: 504 }); }
    }));
    return;
  }

  // 町ごとの筆ポリゴン：アプリ側でこの端末に保存するので、ここでは素通し
  if (url.origin === self.location.origin && url.pathname.includes('fude-sano-')) return;

  // アプリ本体：ネットワーク優先（最新版を取得）、圏外なら保存済みを使う
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match('./index.html'))));
  }
});
