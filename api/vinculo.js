import { json, guard, fail, need } from './_lib.js';
import { ID, allow, count, revoke } from './_widget.js';

// Dar o quitar permiso a un widget. Sólo desde Trazo y con la sesión abierta
export const GET = guard(async req => { need(req); return json({ n: await count() }); });
export const POST = guard(async req => { need(req); const { id } = await req.json().catch(() => ({})); if (typeof id !== 'string' || !ID.test(id)) throw fail('datos', 400); await allow(id); return json({ ok: true }); });
export const DELETE = guard(async req => { need(req); await revoke(); return json({ ok: true }); });
