// Abre sin conexión: primero la red (para tener siempre lo último) y, si falla, lo guardado
const C = 'trazo-4', FILES = ["./", "index.html", "app.css", "preact.js", "icons.js", "glyphs.js", "emojis.js", "core.js", "account.js", "gestures.js", "views.js", "sheets.js", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "fonts/geist-latin-ext-wght-normal.woff2", "fonts/geist-latin-wght-normal.woff2", "fonts/instrument-serif-latin-400-italic.woff2", "fonts/instrument-serif-latin-ext-400-italic.woff2"];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
