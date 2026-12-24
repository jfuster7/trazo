import { json, guard, fail, need, query, fromPage, write, findPages, pool, KEY } from './_lib.js';
import { plan } from './_avisos.js';

// Lo que ha cambiado en Notion desde una fecha (o todo). Va por páginas: si hay más, devuelve «next».
export const GET = guard(async req => {
  need(req);
  const q = new URL(req.url).searchParams, since = +q.get('since'), cur = q.get('cursor'), at = Date.now();
  const r = await query({ page_size: 100, sorts: [{ timestamp: 'last_edited_time', direction: 'ascending' }], ...(since ? { filter: { timestamp: 'last_edited_time', last_edited_time: { on_or_after: new Date(since).toISOString() } } } : {}), ...(cur ? { start_cursor: cur } : {}) });
  return json({ at, items: r.results.map(fromPage).filter(Boolean), next: r.has_more ? r.next_cursor : null });
});

// Guarda cambios: [{key, doc|null, x, m, pid?}]
export const POST = guard(async req => {
  need(req);
  const { items } = await req.json().catch(() => ({}));
  if (!Array.isArray(items) || !items.length || items.length > 20 || !items.every(i => i && KEY.test(i.key) && (i.doc === null || typeof i.doc === 'object') && JSON.stringify(i).length < 150000)) throw fail('datos', 400);
  const known = await findPages(items.filter(i => !i.pid).map(i => i.key));
  const out = await pool(items, async i => { try { return await write({ ...i, pid: i.pid || (known[i.key] && known[i.key].id) }); } catch (e) { console.error(i.key, e.message); return { key: i.key, error: e.code || 'fallo' }; } });
  if (out.every(o => o.error)) throw fail(out[0].error, 502);
  // si falla la cola, lo guardado sigue guardado: la tarea nocturna y la próxima apertura lo vuelven a intentar
  await plan(items.map((i, n) => ({ key: i.key, doc: i.doc, pid: out[n].pid })).filter(r => r.pid)).catch(e => console.error('avisos', e.message));
  return json({ items: out });
});
