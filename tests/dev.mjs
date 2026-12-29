// Servidor de pruebas: la web, las funciones de /api y una imitación de Notion en memoria.
//   node tests/dev.mjs [puerto]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const port = +(process.argv[2] || 8123), root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = new Map(); let seq = 0, calls = 0, down = false, lag = 0;
const text = t => ({ ...t, plain_text: t.text.content });
const norm = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.title ? { title: v.title.map(text) } : v.rich_text ? { rich_text: v.rich_text.map(text) } : v]));
const str = p => ((p && (p.rich_text || p.title)) || []).map(x => x.plain_text).join('');
const val = p => p && p.date ? p.date.start : null;
const hit = (pg, f) => {
  if (!f) return true; if (f.and) return f.and.every(x => hit(pg, x)); if (f.or) return f.or.some(x => hit(pg, x));
  if (f.timestamp) { const c = f.last_edited_time, t = Date.parse(pg.last_edited_time); return c.on_or_after ? t >= Date.parse(c.on_or_after) : t < Date.parse(c.before); }
  const p = pg.properties[f.property]; if (f.rich_text) return f.rich_text.starts_with ? str(p).startsWith(f.rich_text.starts_with) : str(p) === f.rich_text.equals; if (f.select) return !!(p && p.select && p.select.name === f.select.equals); if (f.checkbox) return !!(p && p.checkbox) === f.checkbox.equals; if (f.date) return !!val(p) && (f.date.on_or_before ? Date.parse(val(p)) <= Date.parse(f.date.on_or_before) : Date.parse(val(p)) >= Date.parse(f.date.on_or_after));
  throw new Error('filtro sin imitar');
};
const minute = () => new Date(Math.floor(Date.now() / 6e4) * 6e4).toISOString();
function fake(method, path, body) {
  calls++; if (down) return [503, { code: 'service_unavailable' }];
  if (path.endsWith('/query')) { const L = [...pages.values()].filter(p => !p.archived && hit(p, body.filter)).sort((a, b) => a.n - b.n), i = +(body.start_cursor || 0), n = Math.min(body.page_size || 100, 100); return [200, { results: L.slice(i, i + n), has_more: L.length > i + n, next_cursor: String(i + n) }]; }
  if (method === 'POST' && path === '/v1/pages') { const id = '00000000-0000-4000-8000-' + String(++seq).padStart(12, '0'), p = { id, n: seq, archived: false, created_time: minute(), last_edited_time: minute(), properties: norm(body.properties) }; pages.set(id, p); return [200, p]; }
  const p = pages.get(path.split('/').pop()); if (!p) return [404, { code: 'object_not_found' }];
  if (method === 'GET') return [200, p]; if (p.archived) return [400, { code: 'validation_error' }];
  if (body.archived) p.archived = true; Object.assign(p.properties, norm(body.properties || {})); p.last_edited_time = minute(); return [200, p];
}
const body = q => new Promise(r => { const s = []; q.on('data', d => s.push(d)); q.on('end', () => { q.bin = Buffer.concat(s); r(q.bin.toString()); }); });
process.env.NOTION_API = `http://localhost:${port}/_notion`; process.env.NOTION_TOKEN ??= 'prueba'; process.env.TRAZO_PASSWORD ??= 'contraseña de prueba';
process.env.TRAZO_COLA = `http://localhost:${port}/_cola`; const cola = [], avisos = []; let pushCode = 201; const { deliver } = await import('../api/_avisos.js');
const fn = {}; for (const n of ['session', 'sync', 'cron', 'push', 'widget', 'vinculo']) fn[n] = await import(`../api/${n}.js`);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
createServer(async (q, s) => {
  const u = new URL(q.url, 'http://localhost:' + port), b = await body(q);
  const send = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  if (u.pathname.startsWith('/_notion')) return send(...fake(q.method, u.pathname.slice(8), b ? JSON.parse(b) : null));
  if (u.pathname === '/_cola') { const m = JSON.parse(b); if (!cola.some(c => c.opt.idempotencyKey === m.opt.idempotencyKey)) cola.push(m); return send(200, {}); }
  if (u.pathname.startsWith('/_push/')) { avisos.push({ a: u.pathname, h: q.headers, b: q.bin.toString('base64') }); s.writeHead(pushCode); return s.end(); }
  if (u.pathname === '/_avisos') { const o = b ? JSON.parse(b) : {}; if (o.code) pushCode = o.code; let r = null; if (o.entrega) try { r = await deliver(o.entrega); } catch (e) { r = 'error: ' + e.message; } return send(200, { r, cola, avisos }); }
  if (u.pathname === '/_test') { const o = b ? JSON.parse(b) : {}; if ('down' in o) down = o.down; if (o.edit) { const p = [...pages.values()].find(p => str(p.properties.Clave) === o.edit || str(p.properties.Tarea) === o.edit); Object.assign(p.properties, norm(o.props)); p.last_edited_time = minute(); } if (o.age) pages.forEach(p => p.last_edited_time = new Date(Date.parse(p.last_edited_time) - o.age).toISOString()); return send(200, { calls, rows: [...pages.values()].filter(p => !p.archived).map(p => ({ id: p.id, clave: str(p.properties.Clave), tarea: str(p.properties.Tarea), tipo: p.properties.Tipo && p.properties.Tipo.select && p.properties.Tipo.select.name, hecha: !!(p.properties.Hecha && p.properties.Hecha.checkbox), dia: val(p.properties['Día']), oculta: !!(p.properties.Oculta && p.properties.Oculta.checkbox), icono: str(p.properties.Icono), proyecto: str(p.properties.Proyecto), iconop: str(p.properties['Icono proyecto']) })) }); }
  const m = u.pathname.match(/^\/api\/(\w+)$/);
  if (m) { const h = fn[m[1]] && fn[m[1]][q.method]; if (!h) return send(405, {}); const r = await h(new Request(u, { method: q.method, headers: q.headers, ...(b && q.method !== 'GET' ? { body: b } : {}) })); s.writeHead(r.status, Object.fromEntries(r.headers)); return s.end(Buffer.from(await r.arrayBuffer())); }
  const f = u.pathname === '/' ? '/index.html' : u.pathname;
  try { const d = await readFile(join(root, f)); s.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream' }); s.end(d); } catch (e) { s.writeHead(404); s.end(); }
}).listen(port, () => console.log('http://localhost:' + port));
