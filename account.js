// Trazo · cuenta: sincroniza con Notion a través de /api
'use strict';
// El dispositivo manda sobre lo que se ve; Notion es el punto de encuentro. Por cada elemento se guarda
// la última versión común («base»): al recibir cambios se mezclan campo a campo y sólo se envía lo distinto.
const SY = (() => {
  const LB = 'trazo:sync', LSOLO = 'trazo:solo', DAY = 864e5;
  const st = { configured: false, in: false, weak: 0, at: 0, busy: false, err: '', login: false };
  let B = { items: {}, gone: {}, since: 0, full: 0 }, timer = 0, again = false, fails = 0;
  try { B = { ...B, ...JSON.parse(localStorage.getItem(LB) || '{}') }; } catch (e) { }
  const keep = () => { try { localStorage.setItem(LB, JSON.stringify(B)); } catch (e) { } };
  const call = async (path, opt = {}) => {
    const r = await fetch('/api/' + path, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined, ...opt, headers: { 'content-type': 'application/json', 'x-trazo': '1' } });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw Object.assign(new Error((j && j.error) || 'red'), { status: r.status });
    return j;
  };
  const get = key => key === 'meta/settings' ? S.settings : (([k, id]) => S[k] && S[k][id])(key.split('/'));
  const put = (key, v) => { if (key === 'meta/settings') { if (v) { S.settings = { ...DEFAULTS, ...v }; applyMode(); } return; } const [k, id] = key.split('/'); if (v) S[k][id] = v; else delete S[k][id]; };
  const keys = () => ['meta/settings', ...KINDS.flatMap(k => Object.keys(S[k]).map(id => k + '/' + id))];
  // lo que el widget necesita y no está en la propia tarea
  function extra(key, v) {
    if (!key.startsWith('tasks/')) return key.startsWith('meta/') ? null : { i: icoOf(v, key.startsWith('areas/')), p: '', g: '', h: false };
    const p = v.project && S.projects[v.project], a = v.area && S.areas[v.area];
    return { i: emojiOf(v) || '', p: (p || a || {}).title || '', g: p || a ? icoOf(p || a, !p) : '', h: !!(p && (p.done || p.trash)) };
  }
  const same = (a, b) => canon(a) === canon(b);
  // campos que cambiaron aquí ganan; el resto llega de fuera
  function blend(loc, base, rem) {
    if (!base) return { ...loc, ...rem };
    const out = { ...rem };
    new Set([...Object.keys(loc), ...Object.keys(rem), ...Object.keys(base)]).forEach(f => { if (canon(loc[f] ?? null) !== canon(base[f] ?? null)) out[f] = loc[f]; });
    return out;
  }
  const whole = (key, d) => key.startsWith('tasks/') ? { ...newTask({ created: d.created, ord: d.ord, dord: d.ord }), ...d } : key.startsWith('projects/') ? { ...newProject(), ...d } : d;

  function receive(list, full) {
    let n = 0; const seen = new Set();
    for (const r of list) {
      seen.add(r.key); const b = B.items[r.key], loc = get(r.key);
      if (b && (r.m < b.m || r.le < b.le)) continue; // copia antigua: Notion tarda unos segundos en ponerse al día
      if (r.del) { if (B.gone[r.key] >= r.m) continue; B.gone[r.key] = r.m; delete B.items[r.key]; if (loc && r.key !== 'meta/settings' && (!b || same(loc, b.d))) { put(r.key, null); n++; } continue; }
      const doc = whole(r.key, r.doc), was = b && b.d;
      if (!loc && b) { B.items[r.key] = { ...b, p: r.pid, le: r.le, m: r.m }; continue; } // eliminada aquí, pendiente de enviar
      const next = !loc || (!b && r.key === 'meta/settings') ? doc : blend(loc, was, doc);
      B.items[r.key] = { p: r.pid, le: r.le, m: r.m, d: doc, x: r.fresh ? 0 : r.x || null };
      if (!loc || !same(loc, next)) { put(r.key, next); n++; }
      if (r.key.startsWith('tasks/') && was) follow(next, was);
    }
    if (full) Object.keys(B.items).forEach(key => {
      const b = B.items[key]; if (seen.has(key) || Date.now() - b.le < 6e5) return;
      const loc = get(key); delete B.items[key]; if (loc && key !== 'meta/settings' && same(loc, b.d)) { put(key, null); n++; }
    });
    return n;
  }
  // una tarea que se repite, marcada (o desmarcada) desde el widget o Notion
  function follow(t, was) {
    if (t.done && !was.done && t.repeat && !t.spawn) { const c = nextOf(t, iso(new Date(t.done))); if (!S.tasks[c.id]) S.tasks[c.id] = c; S.tasks[t.id] = { ...S.tasks[t.id], spawn: c.id }; }
    if (!t.done && was.done && was.spawn) { const c = S.tasks[was.spawn]; if (c && !c.done) delete S.tasks[c.id]; }
  }
  const stamp = (key, b) => Math.max(Date.now(), ((b && b.m) || 0) + 1, (B.gone[key] || 0) + 1);
  function pending() {
    const out = [];
    keys().forEach(key => {
      const v = get(key), b = B.items[key]; if (key === 'meta/settings' && !b && !B.full) return;
      const x = v.done && b && b.x ? b.x : extra(key, v);
      if (!b || !same(v, b.d) || !same(x, b.x)) out.push({ key, doc: JSON.parse(JSON.stringify(v)), x, pid: b && b.p, m: stamp(key, b) });
    });
    Object.keys(B.items).forEach(key => { const b = B.items[key]; if (!get(key)) out.push({ key, doc: null, pid: b.p, m: stamp(key, b) }); });
    return out;
  }
  const idle = () => new Promise(r => whenIdle(r));
  async function pull() {
    const full = !B.since || Date.now() - B.full > DAY, list = []; let cur = null, at = 0;
    do { const r = await call('sync?' + new URLSearchParams({ ...(full ? {} : { since: B.since }), ...(cur ? { cursor: cur } : {}) })); at = at || r.at; list.push(...r.items); cur = r.next; } while (cur);
    await idle(); const n = receive(list, full);
    B.since = at - 18e4; if (full) { B.full = at; Object.keys(B.gone).forEach(k => { if (Date.now() - B.gone[k] > 60 * DAY) delete B.gone[k]; }); } keep();
    if (n) { saveNow(); commit(); }
  }
  async function push() {
    for (let round = 0; round < 200; round++) {
      const L = pending().slice(0, 9); if (!L.length) return;
      const { items } = await call('sync', { method: 'POST', body: JSON.stringify({ items: L }) }); let bad = 0;
      items.forEach((r, i) => { const it = L[i]; if (r.error) { bad++; return; } if (it.doc) B.items[it.key] = { p: r.pid, le: r.le, m: it.m, d: it.doc, x: it.x }; else { delete B.items[it.key]; B.gone[it.key] = it.m; } });
      keep(); if (bad) throw new Error(items.find(r => r.error).error);
    }
  }
  const paint = () => { if (UI.tab === 'ajustes') whenIdle(() => commit({ anim: false })); };
  async function run() {
    clearTimeout(timer); if (!st.in) return; if (st.busy) { again = true; return; }
    if (navigator.onLine === false) { st.err = 'red'; return paint(); }
    st.busy = true; again = false; paint();
    try { await pull(); await push(); st.at = Date.now(); st.err = ''; fails = 0; AV.check(); }
    catch (e) {
      st.err = !e.message || /^(Type|Timeout|Abort)Error$/.test(e.name) ? 'red' : e.message; fails++; console.warn('sync', st.err);
      if (e.status === 401) { st.in = false; st.login = true; toast('La sesión ha caducado. Vuelve a entrar.'); }
    }
    st.busy = false; paint();
    if (st.in) next(again ? 300 : fails ? Math.min(3e5, 4000 * 2 ** fails) : 6e4);
  }
  function next(ms) { clearTimeout(timer); if (document.hidden && ms > 5000) return; timer = setTimeout(run, ms); }
  const poke = () => { if (!st.in) return; if (st.busy) again = true; else if (!fails) next(1200); };
  document.addEventListener('visibilitychange', () => { if (!st.in) return; if (document.hidden) { if (pending().length) run(); } else run(); });
  addEventListener('online', () => { fails = 0; run(); }); addEventListener('offline', () => paint());
  async function init() {
    try {
      const r = await call('session'); Object.assign(st, r); let solo = false; try { solo = localStorage.getItem(LSOLO); } catch (e) { }
      if (r.configured && !r.in && !solo) { st.login = true; whenIdle(() => commit({ anim: false })); }
      if (r.in) run(); paint(); VIN.go();
    } catch (e) { if (Object.keys(B.items).length) { st.configured = st.in = true; st.err = 'red'; next(8000); } }
  }
  async function enter(password) { await call('session', { method: 'POST', body: JSON.stringify({ password }) }); try { localStorage.removeItem(LSOLO); } catch (e) { } Object.assign(st, { in: true, login: false, err: '' }); fails = 0; commit({ anim: false }); run(); VIN.go(); }
  async function leave() { await AV.disable(true); try { await call('session', { method: 'DELETE' }); } catch (e) { return toast('No se ha podido cerrar la sesión'); } solo(); toast('Sesión cerrada. Tus tareas siguen en este dispositivo.'); }
  function solo() { clearTimeout(timer); try { localStorage.setItem(LSOLO, '1'); } catch (e) { } Object.assign(st, { in: false, login: false }); commit({ anim: false }); }
  return { st, call, init, run, poke, enter, leave, solo, pending, get base() { return B; } };
})();

const SYERR = { red: 'Sin conexión', sesion: 'Vuelve a entrar', 'clave-notion': 'Revisa la clave de Notion', 'sin-acceso-notion': 'Falta el permiso en Notion', notion: 'Notion no responde' };
const syncLabel = () => { const s = SY.st; if (!s.configured) return 'En este dispositivo'; if (!s.in) return 'Desactivada'; if (s.err || navigator.onLine === false) { const n = SY.pending().length; if (navigator.onLine === false || s.err === 'red') return n ? `Sin conexión · ${n} por enviar` : 'Sin conexión'; } if (s.err) return SYERR[s.err] || 'Se reintentará'; if (!s.at) return 'Sincronizando…'; const m = Math.floor((Date.now() - s.at) / 6e4); return m < 2 ? 'Al día' : `Hace ${m} min`; };
function syncMenu() {
  const s = SY.st;
  if (!s.configured) return toast('Las tareas se quedan en este dispositivo. Haz copias de vez en cuando.');
  if (!s.in) { s.login = true; return commit({ anim: false }); }
  actions('Sincronización', [{ icon: 'refresh-cw', label: 'Sincronizar ahora', fn: () => SY.run() }, { icon: 'external-link', label: 'Abrir la base en Notion', fn: () => open('https://app.notion.com/p/43f603eeccfa81e38977ed809dd758e1', '_blank', 'noopener') }, { icon: 'log-out', label: 'Cerrar sesión en este dispositivo', danger: 1, fn: () => SY.leave() }], 'Tus tareas se guardan en tu Notion y son las mismas en todos tus dispositivos y en el widget.');
}
function Login() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), ref = useRef(), weak = SY.st.weak;
  const go = async e => {
    e.preventDefault(); const v = ref.current.value; if (!v || busy) return; setBusy(true); setErr('');
    try { await SY.enter(v); } catch (x) { setBusy(false); setErr({ incorrecta: 'Esa no es la contraseña.', espera: 'Demasiados intentos. Espera unos minutos.', corta: 'La contraseña guardada en Vercel es demasiado corta.' }[x.message] || 'No hay conexión. Inténtalo otra vez.'); if (x.message === 'incorrecta') { ref.current.select(); anim(ref.current.closest('label'), { transform: ['none', 'translateX(-7px)', 'translateX(6px)', 'translateX(-3px)', 'none'] }, { duration: 320 }); } }
  };
  return html`<div class="layer login"><form onSubmit=${go}><img src="icons/logo-192.png" width="72" height="72" alt="" /><h1>Trazo</h1><p class="serif">Tus tareas, en todos tus dispositivos</p>
    ${weak ? html`<p class="note">La contraseña guardada en Vercel necesita al menos ${weak} caracteres. Cámbiala allí y vuelve a publicar.</p>` : html`<input type="text" name="username" autocomplete="username" value="trazo" hidden readonly /><label class="find"><${Ic} n="shield-check" s=${19} w=${2} /><input id="pw" type="password" name="password" autocomplete="current-password" placeholder="Contraseña" aria-label="Contraseña" enterkeyhint="go" ref=${ref} /></label><button class="pillb" type="submit" disabled=${busy}>${busy ? 'Entrando…' : 'Entrar'}</button>`}
    <p class="err" role="alert">${err}</p><button type="button" class="tb" onClick=${() => SY.solo()}>Usar sin sincronizar</button></form></div>`;
}
