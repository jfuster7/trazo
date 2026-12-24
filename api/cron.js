import { json, guard, configured, queryAll, fromPage, write, findPages, nextOf, today, addDays, notion, pool } from './_lib.js';
import { planAll } from './_avisos.js';

// Cada noche: crea la siguiente vez de lo que se repite y se marcó fuera de la app (widget o Notion),
// programa los avisos de los próximos días y manda a la papelera de Notion lo que se eliminó en Trazo hace más de 30 días.
// Repetirlo no cambia nada, y no devuelve datos.
export const GET = guard(async () => {
  if (!configured()) return json(null, 204);
  const T = today();
  const rows = (await queryAll({ and: [{ property: 'Tipo', select: { equals: 'Tarea' } }, { property: 'Hecha', checkbox: { equals: true } }, { property: 'Papelera', checkbox: { equals: false } }, { property: 'Hecha el', date: { on_or_after: addDays(T, -10) } }] })).map(fromPage).filter(r => r && r.doc && r.doc.repeat && !r.doc.spawn);
  if (rows.length) {
    const st = (await queryAll({ property: 'Tipo', select: { equals: 'Ajustes' } }, 1)).map(fromPage).find(Boolean), ws = st && st.doc.weekStart != null ? st.doc.weekStart : 1;
    const next = rows.map(r => ({ r, n: nextOf(r.doc, ws, new Date(r.doc.done) < Date.now() ? dayOf(r.doc.done) : T) })), known = await findPages(next.slice(0, 90).map(x => 'tasks/' + x.n.id));
    await pool(next.slice(0, 90), async ({ r, n }) => {
      const key = 'tasks/' + n.id, m = Date.now();
      const k = known[key]; if (!k || k.gone) await write({ key, pid: k && k.id, doc: n, x: r.x, m });
      await write({ key: r.key, pid: r.pid, doc: { ...r.doc, spawn: n.id }, x: r.x, m: Math.max(m, r.m + 1) });
    });
  }
  const old = await queryAll({ and: [{ property: 'Tipo', select: { equals: 'Borrada' } }, { timestamp: 'last_edited_time', last_edited_time: { before: addDays(T, -30) } }] }, 2);
  await pool(old, p => notion('PATCH', '/pages/' + p.id, { archived: true }));
  await planAll().catch(e => console.error('avisos', e.message)); // avisos de los próximos días
  return json(null, 204);
});
const dayOf = ms => new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TRAZO_TZ || 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
