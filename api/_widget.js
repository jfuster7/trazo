// Trazo · widget: la clave de cada widget y su permiso. Un widget sólo lee las tareas con fecha cercana y las marca o desmarca
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { notion, query, fail, configured, weak } from './_lib.js';

const env = process.env, DS = env.NOTION_DATA_SOURCE || '43f603ee-ccfa-81aa-bfab-000bc11d98b7';
export const ID = /^[a-z2-7]{16}\d{4}$/; // las 4 últimas cifras son el código que se ve en el widget y en Trazo
// la clave sale del identificador: no se guarda en ningún sitio, y cambia si cambias la contraseña o la clave de Notion
const secret = () => createHash('sha256').update('widget|' + env.TRAZO_PASSWORD + '|' + env.NOTION_TOKEN).digest();
const keyOf = id => createHmac('sha256', secret()).update(id).digest('base64url');
const same = (a, b) => { const x = createHash('sha256').update(a).digest(), y = createHash('sha256').update(b).digest(); return timingSafeEqual(x, y); };
export function fresh() {
  if (!configured() || weak()) throw fail('sin-configurar', 503);
  const L = 'abcdefghijklmnopqrstuvwxyz234567', id = [...randomBytes(16)].map(b => L[b % 32]).join('') + String(randomBytes(4).readUInt32BE() % 10000).padStart(4, '0');
  return { id, clave: keyOf(id) };
}
// el identificador, si la clave es suya; si no, null
export function holder(req) {
  if (!configured() || weak()) return null;
  const m = /^Bearer ([a-z2-7]{16}\d{4})\.([\w-]{20,80})$/.exec(req.headers.get('authorization') || '');
  return m && same(m[2], keyOf(m[1])) ? m[1] : null;
}

/* ───────── Widgets con permiso: una fila «widget/…» cada uno ───────── */
const text = s => [{ type: 'text', text: { content: s } }], str = p => ((p && p.rich_text) || []).map(x => x.plain_text ?? '').join('');
export const rowKey = id => 'widget/' + id;
const rows = async () => (await query({ page_size: 50, filter: { property: 'Clave', rich_text: { starts_with: 'widget/' } } })).results;
let cache = null; // un minuto: anular un permiso tarda como mucho eso. Las claves sin permiso no pueden provocar más de una consulta cada 3 s
export async function allowed(id) {
  const age = cache ? Date.now() - cache.at : 1e9; if (age > 6e4 || (age > 3e3 && !cache.S.has(id))) cache = { at: Date.now(), S: new Set((await rows()).map(p => str(p.properties.Clave).slice(7))) };
  return cache.S.has(id);
}
export const count = async () => (await rows()).length;
export async function allow(id) {
  if ((await rows()).some(p => str(p.properties.Clave) === rowKey(id))) return;
  await notion('POST', '/pages', { parent: { type: 'data_source_id', data_source_id: DS }, properties: { Tarea: { title: text('Widget · ' + id.slice(-4)) }, Clave: { rich_text: text(rowKey(id)) } } }); cache = null;
}
export async function revoke() { for (const p of await rows()) await notion('PATCH', '/pages/' + p.id, { archived: true }); cache = null; }
export const isMine = pg => !pg.parent || !pg.parent.data_source_id || pg.parent.data_source_id.replace(/-/g, '') === DS.replace(/-/g, '');
