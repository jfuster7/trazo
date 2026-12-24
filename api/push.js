import { json, guard, fail, need } from './_lib.js';
import { publicKey, validSub, okZone, saveDevice, dropDevice, planAll, planTest } from './_avisos.js';

export const GET = guard(async req => { need(req); return json({ key: publicKey() }); });

// Apunta este dispositivo y programa los avisos que falten. Con «test», manda uno de prueba por el mismo camino que los de verdad
export const POST = guard(async req => {
  need(req);
  const { sub, tz, name, test } = await req.json().catch(() => ({}));
  if (!validSub(sub) || !okZone(tz)) throw fail('datos', 400);
  if (test) { await planTest(sub); return json({ ok: true }); }
  const L = await saveDevice(sub, tz, String(name || 'dispositivo').slice(0, 40));
  return json({ ok: true, n: await planAll(L) });
});

export const DELETE = guard(async req => { need(req); const { endpoint } = await req.json().catch(() => ({})); if (typeof endpoint !== 'string') throw fail('datos', 400); await dropDevice(endpoint); return json({ ok: true }); });
