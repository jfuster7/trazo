// Trazo · servidor: Notion como almacén, contraseña y repetición
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const env = process.env;
const API = env.NOTION_API || 'https://api.notion.com';
const DS = env.NOTION_DATA_SOURCE || '43f603ee-ccfa-81aa-bfab-000bc11d98b7'; // base «Trazo»
const ZONE = env.TRAZO_TZ || 'Europe/Zurich';
export const MIN_PASS = 10;
export const build = createHash('sha256').update(env.VERCEL_DEPLOYMENT_ID || 'local').digest('hex').slice(0, 10); // qué versión responde

/* ───────── Respuestas ───────── */
export const json = (body, status = 200, headers = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', ...headers } });
export const guard = fn => async req => {
  try { return await fn(req); } catch (e) {
    console.error(e.message);
    return json({ error: e.code || 'fallo' }, e.status || 500);
  }
};
export const fail = (code, status) => Object.assign(new Error(code), { code, status });

/* ───────── Sesión: una contraseña, una cookie firmada ───────── */
export const configured = () => !!(env.NOTION_TOKEN && env.TRAZO_PASSWORD);
export const weak = () => (env.TRAZO_PASSWORD || '').length < MIN_PASS;
// si cambias la contraseña o la clave de Notion, se cierran todas las sesiones
const secret = () => createHash('sha256').update('trazo|' + env.TRAZO_PASSWORD + '|' + env.NOTION_TOKEN).digest();
const sign = exp => createHmac('sha256', secret()).update(String(exp)).digest('base64url');
const same = (a, b) => { const x = createHash('sha256').update(a).digest(), y = createHash('sha256').update(b).digest(); return timingSafeEqual(x, y); };
const COOKIE = '__Host-trazo', YEAR = 31536000;
const cookie = (v, age) => `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
export const checkPass = p => typeof p === 'string' && p.length < 500 && same(p, env.TRAZO_PASSWORD);
export const openSession = () => { const exp = Math.floor(Date.now() / 1000) + YEAR; return cookie(exp + '.' + sign(exp), YEAR); };
export const endSession = () => cookie('', 0);
export function signedIn(req) {
  if (!configured() || weak()) return false;
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-trazo=(\d+)\.([\w-]+)/);
  return !!m && +m[1] > Date.now() / 1000 && same(m[2], sign(m[1]));
}
export function need(req) {
  if (!configured()) throw fail('sin-configurar', 503);
  if (!signedIn(req)) throw fail('sesion', 401);
  // los cambios sólo se aceptan desde la propia app
  if (req.method !== 'GET' && req.headers.get('x-trazo') !== '1') throw fail('origen', 403);
}

/* ───────── Notion ───────── */
export async function notion(method, path, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + '/v1' + path, { method, headers: { authorization: 'Bearer ' + env.NOTION_TOKEN, 'notion-version': '2025-09-03', 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(25000) });
    if (r.ok) return r.json();
    const e = await r.json().catch(() => ({}));
    if ((r.status === 429 || r.status >= 500 || r.status === 409) && i < 4) { await new Promise(f => setTimeout(f, Math.min(8000, 1000 * (+r.headers.get('retry-after') || .5 * 2 ** i)))); continue; }
    throw Object.assign(fail(r.status === 401 ? 'clave-notion' : r.status === 404 ? 'sin-acceso-notion' : 'notion', 502), { http: r.status, detail: e.code, message: `Notion ${r.status} ${e.code || ''}` });
  }
}
export const query = body => notion('POST', `/data_sources/${DS}/query`, body);
export async function queryAll(filter, max = 20) {
  const out = []; let cur;
  for (let i = 0; i < max; i++) { const r = await query({ filter, page_size: 100, ...(cur ? { start_cursor: cur } : {}) }); out.push(...r.results); if (!r.has_more) break; cur = r.next_cursor; }
  return out;
}

/* ───────── Fila ↔ documento ───────── */
const KIND = { tasks: 'Tarea', projects: 'Proyecto', areas: 'Área', meta: 'Ajustes' };
const SLOT = { am: 'Mañana', pm: 'Tarde', eve: 'Noche' }, SLOT_R = { 'Mañana': 'am', Tarde: 'pm', Noche: 'eve' };
export const KEY = /^(?:(?:tasks|projects|areas)\/[\w-]{1,80}|meta\/settings)$/;
// Notion admite 2000 caracteres por trozo; no se parte ningún emoji por la mitad
function rich(s) {
  const out = []; s = String(s || '');
  for (let i = 0; i < s.length;) { let n = Math.min(s.length, i + 1900); const c = s.charCodeAt(n - 1); if (n < s.length && c >= 0xD800 && c <= 0xDBFF) n--; out.push({ type: 'text', text: { content: s.slice(i, n) } }); i = n; }
  return out;
}
const plain = p => ((p && (p.rich_text || p.title)) || []).map(x => x.plain_text ?? (x.text && x.text.content) ?? '').join('');
const day = p => (p && p.date && p.date.start ? p.date.start.slice(0, 10) : null);
const date = s => ({ date: s ? { start: s } : null });

export function toProps({ key, doc, x, m }) {
  const k = key.split('/')[0], d = doc || {}, i = x || {};
  if (!doc) return { Tarea: { title: rich('Borrada') }, Tipo: { select: { name: 'Borrada' } }, Clave: { rich_text: rich(key) }, Datos: { rich_text: rich(JSON.stringify({ m, del: 1 })) }, Hecha: { checkbox: false }, 'Hecha el': date(null), 'Día': date(null), 'Límite': date(null), Proyecto: { rich_text: [] }, Icono: { rich_text: [] } };
  return {
    Tarea: { title: rich(k === 'meta' ? 'Ajustes de Trazo' : d.title) }, Tipo: { select: { name: KIND[k] } }, Clave: { rich_text: rich(key) }, Datos: { rich_text: rich(JSON.stringify({ m, d })) },
    Hecha: { checkbox: !!d.done }, 'Hecha el': date(d.done ? new Date(d.done).toISOString() : null), Papelera: { checkbox: !!d.trash }, Oculta: { checkbox: !!i.h },
    'Día': date(d.when), 'Límite': date(d.due), Hora: { rich_text: rich(d.time) }, Momento: { select: d.slot && SLOT[d.slot] ? { name: SLOT[d.slot] } : null },
    Proyecto: { rich_text: rich(i.p) }, Icono: { rich_text: rich(i.i) }, 'Icono proyecto': { rich_text: rich(i.g) }, Orden: { number: d.dord ?? d.ord ?? null },
  };
}

export function fromPage(pg) {
  const p = pg.properties, le = Date.parse(pg.last_edited_time), tipo = p.Tipo && p.Tipo.select && p.Tipo.select.name, title = plain(p.Tarea);
  let key = plain(p.Clave), j = null; try { j = JSON.parse(plain(p.Datos)); } catch (e) { }
  const base = { pid: pg.id, le, m: (j && j.m) || 0 };
  if (tipo === 'Borrada') return KEY.test(key) ? { ...base, key, del: true } : null;
  let doc = j && j.d;
  if (!key) { // fila escrita a mano en Notion
    if (!title || (tipo && tipo !== 'Tarea')) return null;
    key = 'tasks/n' + pg.id.replace(/-/g, '');
  }
  if (!KEY.test(key)) return null;
  const [k, id] = key.split('/');
  if (k === 'meta') return doc ? { ...base, key, doc } : null;
  const c = Date.parse(pg.created_time) || le;
  doc = { id, title: '', ord: c, created: c, ...(doc || {}), id };
  const was = JSON.stringify(doc);
  if (title !== (doc.title || '')) doc.title = title;
  // «fresh»: los datos guardados no cuadran con las columnas (se tocó desde Notion o el widget); el cliente los pone al día
  const out = x => ({ ...base, key, doc, ...(x ? { x } : {}), ...(!j || JSON.stringify(doc) !== was ? { fresh: true } : {}) });
  const x = { i: plain(p.Icono), p: plain(p.Proyecto), g: plain(p['Icono proyecto']), h: !!(p.Oculta && p.Oculta.checkbox) };
  if (k === 'areas') return out(x);
  const set = (f, v) => { if ((doc[f] ?? null) !== v) doc[f] = v; };
  const w = day(p['Día']); if (w !== (doc.when ?? null)) { doc.when = w; if (w) doc.some = false; }
  set('due', day(p['Límite']));
  const done = !!(p.Hecha && p.Hecha.checkbox), at = p['Hecha el'] && p['Hecha el'].date && Date.parse(p['Hecha el'].date.start);
  if (done && (!doc.done || (at && Math.abs(at - doc.done) > 9e4))) { doc.done = at || le; doc.spawn = null; } else if (!done && doc.done) { doc.done = null; doc.spawn = null; }
  const tr = !!(p.Papelera && p.Papelera.checkbox); if (tr && !doc.trash) doc.trash = le; else if (!tr && doc.trash) doc.trash = null;
  if (k === 'tasks') {
    const h = plain(p.Hora).trim(), H = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(h), t = H ? H[1].padStart(2, '0') + ':' + H[2] : null;
    if (!h || H) set('time', t);
    const s = p.Momento && p.Momento.select ? SLOT_R[p.Momento.select.name] || '' : ''; if (s !== (doc.slot || '')) doc.slot = s;
  }
  return out(x);
}

export async function write(it) {
  const properties = toProps(it), make = () => notion('POST', '/pages', { parent: { type: 'data_source_id', data_source_id: DS }, properties });
  let pg;
  if (it.pid) {
    try { pg = await notion('PATCH', '/pages/' + it.pid, { properties }); }
    catch (e) { if (!(e.http === 404 || e.http === 400)) throw e; if (e.http === 400 && !/archiv|trash/i.test(e.message + e.detail)) { const c = await notion('GET', '/pages/' + it.pid).catch(() => null); if (c && !c.archived && !c.in_trash) throw e; } pg = it.doc ? await make() : null; }
  } else pg = it.doc ? await make() : null;
  return pg ? { key: it.key, pid: pg.id, le: Date.parse(pg.last_edited_time), m: it.m } : { key: it.key, gone: true };
}
// páginas que ya existen para estas claves (evita duplicados si se corta la conexión)
export async function findPages(keys) {
  const map = {}; if (!keys.length) return map;
  (await queryAll({ or: keys.map(k => ({ property: 'Clave', rich_text: { equals: k } })) }, 2)).forEach(p => { map[plain(p.properties.Clave)] = { id: p.id, gone: !!(p.properties.Tipo.select && p.properties.Tipo.select.name === 'Borrada') }; });
  return map;
}
// de tres en tres, para respetar el ritmo que admite Notion
export async function pool(items, fn, n = 3) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out; }

/* ───────── Repetición (igual que en core.js) ───────── */
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); }, iso = d => d.toISOString().slice(0, 10);
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((D(a) - D(b)) / 864e5);
const addMonths = (s, n, dom) => { const d = D(s), want = dom || d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(want, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return iso(d); };
export function nextDate(rep, from, ws = 1) {
  const n = Math.max(1, rep.every || 1), start = s => addDays(s, -((D(s).getUTCDay() - ws + 7) % 7));
  if (rep.unit === 'day') return addDays(from, n);
  if (rep.unit === 'week') {
    const days = rep.days && rep.days.length ? rep.days : [D(from).getUTCDay()], base = start(from);
    for (let i = 1; i <= 7 * n + 7; i++) { const c = addDays(from, i); if (days.includes(D(c).getUTCDay()) && Math.round(diffDays(start(c), base) / 7) % n === 0) return c; }
    return addDays(from, 7 * n);
  }
  return addMonths(from, rep.unit === 'month' ? n : 12 * n, rep.dom);
}
// la siguiente vez de una tarea que se repite; el nombre depende de la fecha para que nunca salga doble
export function nextOf(t, ws, T) {
  const from = t.repeat.after ? T : (t.when && t.when > T ? t.when : T), nx = nextDate(t.repeat, from, ws), now = Date.now();
  return { ...t, id: t.id.split('_')[0] + '_' + nx, when: nx, done: null, spawn: null, created: now, check: (t.check || []).map(c => ({ ...c, d: false })), due: t.due && t.when ? addDays(nx, diffDays(t.due, t.when)) : null };
}
