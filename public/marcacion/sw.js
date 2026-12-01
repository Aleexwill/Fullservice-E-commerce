// Service worker de la PWA de marcación. Alcance: /marcacion/ (solo esta sección).
// Nunca cachea /api ni fotos: los datos de marcación siempre van a la red.
const VERSION = 'marcacion-v3';
const SHELL = ['/marcacion/icon-192.png', '/marcacion/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Archivos estáticos de Next y de la PWA: cache primero (llevan hash o cambian poco)
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/marcacion/icon') || url.pathname.startsWith('/marcacion/models/')) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // Páginas de /marcacion: red primero; sin conexión, la última versión vista
  if (req.mode === 'navigate' && url.pathname.startsWith('/marcacion')) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok && res.type === 'basic' && !res.redirected) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req).then(hit => hit || new Response('Sin conexión. Volvé a intentar cuando tengas señal.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })))
    );
  }
});

// Avisos push (por ejemplo, una empresa tercerizada agregó personal). El servidor envía {title, body, url, tag}.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Full Service', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Full Service', {
    body: d.body || '',
    icon: '/marcacion/icon-192.png',
    badge: '/marcacion/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: typeof d.url === 'string' && d.url.startsWith('/marcacion') ? d.url : '/marcacion' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/marcacion';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.includes('/marcacion') && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
