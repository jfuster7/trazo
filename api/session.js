import { json, guard, fail, configured, weak, checkPass, openSession, endSession, signedIn, MIN_PASS, build } from './_lib.js';

const tries = new Map(); // fallos por dirección en los últimos 10 minutos
const recent = ip => (tries.get(ip) || []).filter(t => Date.now() - t < 6e5);

export const GET = guard(async req => json({ configured: configured(), weak: configured() && weak() ? MIN_PASS : 0, in: signedIn(req), v: build }));

export const POST = guard(async req => {
  if (!configured()) throw fail('sin-configurar', 503);
  if (weak()) throw fail('corta', 503);
  if (req.headers.get('x-trazo') !== '1') throw fail('origen', 403);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || '?', L = recent(ip);
  if (L.length >= 8) throw fail('espera', 429);
  const { password } = await req.json().catch(() => ({}));
  if (!checkPass(password)) {
    if (tries.size > 5000) tries.clear();
    tries.set(ip, [...L, Date.now()]); await new Promise(r => setTimeout(r, 700)); throw fail('incorrecta', 401);
  }
  tries.delete(ip);
  return json({ in: true }, 200, { 'set-cookie': openSession() });
});

export const DELETE = guard(async req => { if (req.headers.get('x-trazo') !== '1') throw fail('origen', 403); return json({ in: false }, 200, { 'set-cookie': endSession() }); });
