// Офлайн-робота: файли застосунку зберігаються на телефоні.
// Після оновлення файлів на GitHub змініть номер версії нижче — телефони підтягнуть нову версію.
const CACHE = 'borty-v15';
// Файли сканера (бібліотека розпізнавання, ~7 МБ) — окреме сховище, яке не стирається при оновленнях застосунку.
const OCR_CACHE = 'borty-ocr-7.0.0';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== OCR_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Спочатку віддаємо збережену копію (працює без інтернету), а у фоні оновлюємо її.
// Запити до таблиці (Apps Script) не кешуються — ними займається сам застосунок.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/ocr/') !== -1) {          // файли сканера не змінюються — без фонового оновлення
    e.respondWith(caches.open(OCR_CACHE).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (cached) { e.waitUntil(fresh); return cached; }
    return (await fresh) || (await cache.match('./index.html')) || Response.error();
  }));
});
