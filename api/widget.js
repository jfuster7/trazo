import { json, guard, fail, queryAll, notion, today, addDays } from './_lib.js';
import { fresh, holder, allowed, isMine } from './_widget.js';

const plain = p => ((p && (p.rich_text || p.title)) || []).map(x => x.plain_text ?? '').join('').trim(), day = p => (p && p.date && p.date.start ? p.date.start.slice(0, 10) : ''), pick = p => (p && p.select && p.select.name) || '';
const on = p => !!(p && p.checkbox), is = (n, v) => ({ property: n, checkbox: { equals: v } });

// Lo que pinta el widget: lo que toca hasta dentro de 8 días y lo hecho desde ayer. Con «nuevo», una clave sin permiso todavía.
// Sin permiso no es un fallo: el widget enseña entonces cómo vincularlo.
export const GET = guard(async req => {
  if (new URL(req.url).searchParams.has('nuevo')) return json(fresh());
  const id = holder(req); if (!id) return json({ vinculado: false, nuevo: true });
  if (!await allowed(id)) return json({ vinculado: false });
  const T = today(), hi = addDays(T, 8), live = [is('Papelera', false), is('Oculta', false)];
  const L = await queryAll({ or: [{ and: [...live, is('Hecha', false), { property: 'Día', date: { on_or_before: hi } }] }, { and: [...live, is('Hecha', false), { property: 'Límite', date: { on_or_before: hi } }] }, { and: [...live, is('Hecha', true), { property: 'Hecha el', date: { on_or_after: addDays(T, -1) } }] }] }, 5);
  const tareas = L.filter(p => pick(p.properties.Tipo) === 'Tarea' || (!pick(p.properties.Tipo) && !plain(p.properties.Clave) && plain(p.properties.Tarea))).map(({ id, properties: p }) => ({
    id: id.replace(/-/g, ''), titulo: plain(p.Tarea), dia: day(p['Día']), limite: day(p['Límite']), hora: plain(p.Hora), momento: pick(p.Momento), icono: plain(p.Icono), proyecto: plain(p.Proyecto),
    orden: (p.Orden && p.Orden.number) || 0, hecha: on(p.Hecha) ? Date.parse(p['Hecha el'] && p['Hecha el'].date && p['Hecha el'].date.start) || 1 : 0,
  }));
  return json({ vinculado: true, tareas });
});

// Marca o desmarca una tarea: { id, hecha, a }
export const POST = guard(async req => {
  const who = holder(req); if (!who) throw fail('sin-permiso', 401);
  const { id, hecha, a } = await req.json().catch(() => ({}));
  if (!/^[0-9a-f]{32}$/.test(id) || typeof hecha !== 'boolean') throw fail('datos', 400);
  const page = '/pages/' + id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'), [ok, pg] = await Promise.all([allowed(who), notion('GET', page)]); if (!ok) throw fail('sin-permiso', 401);
  const p = pg.properties; if (!isMine(pg) || !p.Tarea || !['Tarea', ''].includes(pick(p.Tipo)) || /^(push|widget)\//.test(plain(p.Clave)) || on(p.Papelera)) throw fail('datos', 400);
  const at = Math.abs(a - Date.now()) < 36e5 ? a : Date.now();
  if (on(p.Hecha) !== hecha) await notion('PATCH', page, { properties: { Hecha: { checkbox: hecha }, 'Hecha el': { date: hecha ? { start: new Date(at).toISOString() } : null } } });
  return json({ vinculado: true });
});
