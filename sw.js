/* PROGAMING Service Worker — تخزين مؤقت لهيكل التطبيق فقط. طلبات الـ API لا تُخزَّن أبدًا. */
const CACHE = 'progaming-shell-v3';
const SHELL = [
  '/',
  '/index.html',
  '/css/styles.css',
  '/js/app.js',
  '/js/api.js',
  '/js/ui.js',
  '/js/pages/home.js',
  '/js/pages/product.js',
  '/js/pages/orders.js',
  '/js/pages/wallet.js',
  '/js/pages/account.js',
  '/js/pages/admin.js',
  '/manifest.webmanifest',
  '/img/logo.svg',
  '/img/hero-art.png',
  '/img/steam.svg',
  '/img/pubg.svg',
  '/img/xbox.svg',
  '/img/psn.svg',
  '/img/gift.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/favicon.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // لا نخزّن أي شيء يخص الـ API أو الملفات المرفوعة
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return;

  // التنقل: الشبكة أولًا ثم الكاش (لتمكين العمل دون اتصال بالهيكل)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  // الملفات الثابتة: الكاش أولًا مع تحديث في الخلفية
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
