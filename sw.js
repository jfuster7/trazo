// Abre siempre al instante con lo guardado en el dispositivo, con o sin conexión.
// Cada versión guarda todos sus archivos juntos, así nunca se mezclan dos. La marca la pone «node stamp.mjs» antes de publicar.
const C = 'trazo-69cb907fd4', FILES = ["./", "index.html", "app.css", "preact.js", "icons.js", "glyphs.js", "emojis.js", "core.js", "account.js", "avisos.js", "vinculo.js", "gestures.js", "views.js", "sheets.js", "manifest.webmanifest", "icons/logo-180.png", "icons/logo-192.png", "fonts/geist-latin-ext-wght-normal.woff2", "fonts/geist-latin-wght-normal.woff2"];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'trazo-aviso').map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(caches.open(C).then(async c => await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
// Avisos: cada mensaje del servidor es una notificación visible; al tocarla se abre su tarea
self.addEventListener('push', e => {
  let n = {}; try { n = e.data.json(); } catch (x) { }
  e.waitUntil(self.registration.showNotification(n.title || 'Trazo', { body: n.body || '', tag: n.id, icon: 'icons/logo-192.png', data: { t: n.t || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const t = e.notification.data && e.notification.data.t;
  e.waitUntil((async () => {
    if (t) await (await caches.open('trazo-aviso')).put('/aviso', new Response(JSON.stringify({ t, at: Date.now() })));
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => new URL(c.url).origin === location.origin);
    if (w) { try { await w.focus(); } catch (x) { } w.postMessage({ aviso: 1 }); } else await self.clients.openWindow('./' + (t ? '?t=' + encodeURIComponent(t) : ''));
  })());
});
