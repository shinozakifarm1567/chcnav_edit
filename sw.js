/* 圃場ライン管理 PWA サービスワーカー
   - アプリ本体：オフラインでも開けるように保存（更新があれば次回起動時に反映）
   - 航空写真（地理院タイル）：一度見た場所は圏外でも表示できるように保存（上限あり）
   - 筆ポリゴン（同梱の佐野市分）：最初に保存 */
const VERSION = 'v11';
const APP = 'app-' + VERSION;
const TILES = 'tiles-v1';
const FONTS = 'fonts-v1';
const TILE_MAX = 3000;
const SHELL = [
  './', './index.html', './manifest.webmanifest', './jszip.min.js', './turf.min.js', './flatgeobuf-geojson.min.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  // 佐野市の筆ポリゴン（圏外でも使えるように最初に保存）
  "./fude/6972_1822.json",
  "./fude/6972_1823.json",
  "./fude/6973_1821.json",
  "./fude/6973_1822.json",
  "./fude/6973_1823.json",
  "./fude/6973_1824.json",
  "./fude/6974_1819.json",
  "./fude/6974_1820.json",
  "./fude/6974_1821.json",
  "./fude/6974_1822.json",
  "./fude/6974_1824.json",
  "./fude/6974_1825.json",
  "./fude/6975_1814.json",
  "./fude/6975_1817.json",
  "./fude/6975_1818.json",
  "./fude/6975_1819.json",
  "./fude/6975_1820.json",
  "./fude/6975_1821.json",
  "./fude/6975_1822.json",
  "./fude/6975_1823.json",
  "./fude/6975_1824.json",
  "./fude/6975_1825.json",
  "./fude/6975_1826.json",
  "./fude/6976_1813.json",
  "./fude/6976_1814.json",
  "./fude/6976_1815.json",
  "./fude/6976_1816.json",
  "./fude/6976_1817.json",
  "./fude/6976_1818.json",
  "./fude/6976_1819.json",
  "./fude/6976_1820.json",
  "./fude/6976_1821.json",
  "./fude/6976_1822.json",
  "./fude/6976_1823.json",
  "./fude/6976_1824.json",
  "./fude/6976_1825.json",
  "./fude/6976_1826.json",
  "./fude/6977_1813.json",
  "./fude/6977_1814.json",
  "./fude/6977_1815.json",
  "./fude/6977_1816.json",
  "./fude/6977_1817.json",
  "./fude/6977_1818.json",
  "./fude/6977_1819.json",
  "./fude/6977_1820.json",
  "./fude/6977_1821.json",
  "./fude/6977_1822.json",
  "./fude/6977_1823.json",
  "./fude/6977_1824.json",
  "./fude/6978_1813.json",
  "./fude/6978_1814.json",
  "./fude/6978_1815.json",
  "./fude/6978_1816.json",
  "./fude/6978_1817.json",
  "./fude/6978_1818.json",
  "./fude/6978_1819.json",
  "./fude/6978_1820.json",
  "./fude/6978_1821.json",
  "./fude/6978_1822.json",
  "./fude/6978_1823.json",
  "./fude/6979_1813.json",
  "./fude/6979_1814.json",
  "./fude/6979_1815.json",
  "./fude/6979_1816.json",
  "./fude/6979_1817.json",
  "./fude/6979_1818.json",
  "./fude/6979_1819.json",
  "./fude/6979_1820.json",
  "./fude/6979_1821.json",
  "./fude/6979_1822.json",
  "./fude/6979_1823.json",
  "./fude/6980_1813.json",
  "./fude/6980_1814.json",
  "./fude/6980_1815.json",
  "./fude/6980_1816.json",
  "./fude/6980_1817.json",
  "./fude/6980_1818.json",
  "./fude/6980_1819.json",
  "./fude/6980_1820.json",
  "./fude/6980_1821.json",
  "./fude/6981_1815.json",
  "./fude/6981_1816.json",
  "./fude/6981_1819.json",
  "./fude/6981_1820.json",
  "./fude/6981_1821.json",
  "./fude/index.json"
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

  // アプリ本体：ネットワーク優先（最新版を取得）、圏外なら保存済みを使う
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(req, copy)); }
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match('./index.html'))));
  }
});
