// Phase 5: MadarLife service worker - caches the app shell ONLY.
// Never caches API responses or financial data. /api/* requests are
// never intercepted, so no financial data is ever stored on the device.
const CACHE = 'madarlife-shell-v3';
const SHELL = ['/', '/index.html', '/app.js', '/style.css', '/icon.svg', '/manifest.webmanifest', '/phase2.js', '/phase4.js', '/phase5.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Notification tap: focus the open app tab, or open the app.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('/');
  }));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // never cache API / financial data
  if (SHELL.includes(url.pathname) || url.pathname === '/') {
    e.respondWith(
      caches.match(e.request).then((hit) => {
        const network = fetch(e.request).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        }).catch(() => {
          if (e.request.mode === 'navigate') return caches.match('/index.html');
          return hit || new Response('Offline', { status: 503 });
        });
        return hit || network;
      })
    );
  }
});
