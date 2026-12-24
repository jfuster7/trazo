// Trazo · avisos: cuándo toca cada uno, la cola que los guarda hasta su hora y el envío al móvil
import { createHash, createECDH, createPrivateKey, createCipheriv, hkdfSync, randomBytes, sign } from 'node:crypto';
import { notion, query, queryAll, fromPage, addDays, today, fail, build } from './_lib.js';

const env = process.env, DS = env.NOTION_DATA_SOURCE || '43f603ee-ccfa-81aa-bfab-000bc11d98b7';
const AHEAD = 3 * 864e5; // se encolan los de los próximos tres días; la tarea nocturna va añadiendo los demás
const hash = s => createHash('sha256').update(s).digest('hex');

/* ───────── La hora de un aviso ───────── */
export const okZone = z => { try { return typeof z === 'string' && z.length < 60 && !!new Intl.DateTimeFormat('en', { timeZone: z }); } catch (e) { return false; } };
// «2027-03-28» y «09:30» en una zona horaria → instante, también en los días de cambio de hora
export function instant(d, t, tz) {
  const want = Date.parse(`${d}T${t}:00Z`), f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const wall = ms => { const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
  let at = want; for (let i = 0; i < 3; i++) { const off = wall(at) - want; if (!off) break; at -= off; }
  return at;
}
// rem: minutos de antelación; sin valor, a la hora; -1, sin aviso
export function dueAt(t, tz) {
  if (!t || !t.time || !t.when || t.done || t.trash || t.rem === -1 || !/^\d{4}-\d\d-\d\d$/.test(t.when) || !/^\d\d:\d\d$/.test(t.time)) return null;
  return instant(t.when, t.time, tz) - Math.min(10080, Math.max(0, +t.rem || 0)) * 6e4;
}

/* ───────── Dispositivos que reciben avisos: una fila «push/…» cada uno ───────── */
const str = p => ((p && (p.rich_text || p.title)) || []).map(x => x.plain_text ?? (x.text && x.text.content) ?? '').join('');
const text = s => { const o = []; for (let i = 0; i < s.length; i += 1900) o.push({ type: 'text', text: { content: s.slice(i, i + 1900) } }); return o; };
const asDevice = pg => { try { const d = JSON.parse(str(pg.properties.Datos)); return d.sub && d.sub.endpoint ? { ...d, pid: pg.id } : null; } catch (e) { return null; } };
const HOSTS = /^https:\/\/(?:[\w-]+\.)*(?:push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const keyOf = sub => 'push/' + hash(sub.endpoint).slice(0, 24);
export const validSub = s => !!s && typeof s.endpoint === 'string' && s.endpoint.length < 1500 && (HOSTS.test(s.endpoint) || !!env.TRAZO_COLA) && !!s.keys && Buffer.from(String(s.keys.p256dh), 'base64url').length === 65 && Buffer.from(String(s.keys.auth), 'base64url').length === 16;
export async function devices() { return (await query({ page_size: 50, filter: { property: 'Clave', rich_text: { starts_with: 'push/' } } })).results.map(asDevice).filter(Boolean); }
const zoneOf = L => (L.slice().sort((a, b) => b.seen - a.seen)[0] || {}).tz || env.TRAZO_TZ || 'Europe/Zurich'; // manda el último dispositivo usado: si viajas, la hora es la del sitio donde estás
const store = d => { const { pid, ...data } = d; return { Tarea: { title: text('Avisos · ' + d.name) }, Clave: { rich_text: text(keyOf(d.sub)) }, Datos: { rich_text: text(JSON.stringify(data)) } }; };
export async function saveDevice(sub, tz, name) {
  const L = await devices(), old = L.find(d => d.sub.endpoint === sub.endpoint);
  const d = { sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, tz, name, seen: Date.now(), sent: (old && old.sent) || [] };
  if (old) await notion('PATCH', '/pages/' + old.pid, { properties: store(d) });
  else d.pid = (await notion('POST', '/pages', { parent: { type: 'data_source_id', data_source_id: DS }, properties: store(d) })).id;
  cache = null; return [d, ...L.filter(x => x !== old)];
}
export async function dropDevice(endpoint) { for (const d of (await devices()).filter(d => d.sub.endpoint === endpoint)) await notion('PATCH', '/pages/' + d.pid, { archived: true }); cache = null; }

/* ───────── Cola ───────── */
const queued = new Set(); // lo que esta función ya ha encolado, para no repetir llamadas
async function enqueue(msg, at) {
  const id = hash(msg.k + '|' + at).slice(0, 32); if (queued.has(id)) return id;
  const delaySeconds = Math.max(0, Math.ceil((at - Date.now()) / 1000)), opt = { delaySeconds, retentionSeconds: delaySeconds + 3600, idempotencyKey: id }, body = { ...msg, at, id };
  if (env.TRAZO_COLA) await fetch(env.TRAZO_COLA, { method: 'POST', body: JSON.stringify({ body, opt }) }); // pruebas
  else { const { send } = await import('@vercel/queue'); await send('avisos', body, opt); }
  if (queued.size > 5000) queued.clear(); queued.add(id); return id;
}
let cache = null;
const cached = async () => { if (!cache || Date.now() - cache.at > 6e4) cache = { at: Date.now(), L: await devices() }; return cache.L; };
// rows: [{ key, pid, doc }]
export async function plan(rows, L) {
  const lo = addDays(today(), -1), hi = addDays(today(), 12), near = rows.filter(r => r.doc && r.key.startsWith('tasks/') && r.doc.time && r.doc.when >= lo && r.doc.when <= hi && !r.doc.done && !r.doc.trash);
  if (!near.length) return 0;
  L = L || await cached(); if (!L.length) return 0;
  const tz = zoneOf(L), now = Date.now(); let n = 0;
  for (const r of near) { const at = dueAt(r.doc, tz); if (at == null || at < now - 6e4 || at > now + AHEAD) continue; await enqueue({ k: r.key, p: r.pid }, at); n++; }
  return n;
}
export async function planAll(L) {
  L = L || await devices(); if (!L.length) return 0;
  const rows = (await queryAll({ and: [{ property: 'Tipo', select: { equals: 'Tarea' } }, { property: 'Hecha', checkbox: { equals: false } }, { property: 'Papelera', checkbox: { equals: false } }, { property: 'Día', date: { on_or_after: addDays(today(), -1) } }] })).map(fromPage).filter(Boolean);
  return plan(rows, L);
}
export const planTest = sub => enqueue({ k: 'prueba/' + Date.now(), to: hash(sub.endpoint) }, Date.now() + 15e3);

/* ───────── Llega la hora ───────── */
// La cola entrega en la versión de la web que lo encoló: si ya hay otra más nueva con el mismo aviso, ésta le cede el paso
async function superseded() {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL; if (!host) return false;
  try { const r = await fetch(`https://${host}/api/session`, { signal: AbortSignal.timeout(5000) }); return (await r.json()).v !== build; } catch (e) { return true; }
}
export async function deliver(msg) {
  const { k, p, at, id, to } = msg; if (Date.now() - at > 36e5) return 'tarde';
  let note;
  if (to) note = { title: 'Los avisos funcionan', body: 'Así te llegarán las tareas que tengan hora.' };
  const [pg, all] = await Promise.all([to ? null : notion('GET', '/pages/' + p).catch(e => { if (e.http === 404 || e.http === 400) return null; throw e; }), devices()]);
  if (!to) {
    // se mira cómo está la tarea en este momento: si se ha hecho, movido o borrado, no se avisa
    const r = pg && !pg.archived && !pg.in_trash && fromPage(pg); if (!r || !r.doc || r.key !== k || (r.x && r.x.h)) return 'ya no';
    if (dueAt(r.doc, zoneOf(all)) !== at) return 'cambió';
    note = { title: r.doc.title || 'Sin título', body: [r.doc.rem > 0 ? 'A las ' + r.doc.time : r.doc.time, r.x.p].filter(Boolean).join(' · '), t: k.slice(6) };
  }
  const want = L => L.filter(d => (!to || hash(d.sub.endpoint) === to) && !(d.sent || []).includes(id));
  let L = want(all); if (!L.length) return 'nadie';
  if (await superseded()) { await new Promise(r => setTimeout(r, 6000 + parseInt(build.slice(0, 4), 16) % 14000)); L = want(await devices()); if (!L.length) return 'ya enviado'; }
  let err = null;
  for (const d of L) {
    const s = await push(d.sub, { ...note, id });
    if (s === 404 || s === 410) await notion('PATCH', '/pages/' + d.pid, { archived: true }).catch(() => { }); // se quitó el permiso o se borró la app
    else if (s >= 200 && s < 300) await notion('PATCH', '/pages/' + d.pid, { properties: { Datos: store({ ...d, sent: [...(d.sent || []), id].slice(-40) }).Datos } }).catch(e => console.error('avisos', e.message));
    else { console.error('avisos: el servicio de avisos responde', s); if (s === 0 || s === 429 || s >= 500) err = fail('aviso', 502); }
  }
  if (err) throw err; return 'enviado';
}

/* ───────── Envío cifrado (Web Push: RFC 8291 y 8292) ───────── */
// La clave sale de las variables que ya hay en Vercel: no hace falta configurar ninguna más
let pair = null;
function keys() {
  if (pair) return pair;
  for (let i = 0; ; i++) {
    const e = createECDH('prime256v1'), d = Buffer.from(hkdfSync('sha256', env.TRAZO_PASSWORD + '|' + env.NOTION_TOKEN, 'trazo', 'avisos' + i, 32));
    try { e.setPrivateKey(d); } catch (x) { continue; }
    const q = e.getPublicKey(); return pair = { pub: q.toString('base64url'), key: createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: d.toString('base64url'), x: q.subarray(1, 33).toString('base64url'), y: q.subarray(33).toString('base64url') } }) };
  }
}
export const publicKey = () => keys().pub;
export function seal(sub, data) {
  const ua = Buffer.from(sub.keys.p256dh, 'base64url'), e = createECDH('prime256v1'), me = e.generateKeys(), salt = randomBytes(16);
  const ikm = Buffer.from(hkdfSync('sha256', e.computeSecret(ua), Buffer.from(sub.keys.auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), ua, me]), 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)), nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const c = createCipheriv('aes-128-gcm', cek, nonce), rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([65]), me, c.update(Buffer.concat([Buffer.from(data), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
async function push(sub, note) {
  const { pub, key } = keys(), b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), cut = (s, n) => [...String(s)].slice(0, n).join('');
  const head = b({ typ: 'JWT', alg: 'ES256' }) + '.' + b({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 36000, sub: 'https://' + (env.VERCEL_PROJECT_PRODUCTION_URL || 'trazo-web-six.vercel.app') });
  const jwt = head + '.' + sign('sha256', Buffer.from(head), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  try {
    const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: { authorization: `vapid t=${jwt}, k=${pub}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '43200', urgency: 'high', topic: note.id }, body: seal(sub, JSON.stringify({ ...note, title: cut(note.title, 300), body: cut(note.body, 300) })) });
    if (!r.ok) console.error('avisos', r.status, (await r.text().catch(() => '')).slice(0, 200)); return r.status;
  } catch (e) { return 0; }
}
