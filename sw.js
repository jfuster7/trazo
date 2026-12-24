// Abre siempre al instante con lo guardado en el dispositivo, con o sin conexión.
// Cada versión guarda todos sus archivos juntos, así nunca se mezclan dos. La marca la pone «node stamp.mjs» antes de publicar.
const C = 'trazo-bb43c5dead', FILES = ["./", "index.html", "app.css", "preact.js", "icons.js", "glyphs.js", "emojis.js", "core.js", "account.js", "gestures.js", "views.js", "sheets.js", "manifest.webmanifest", "icons/trazo-180.png", "icons/trazo-192.png", "fonts/geist-latin-ext-wght-normal.woff2", "fonts/geist-latin-wght-normal.woff2", "fonts/instrument-serif-latin-400-italic.woff2", "fonts/instrument-serif-latin-ext-400-italic.woff2"];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(caches.open(C).then(async c => await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
