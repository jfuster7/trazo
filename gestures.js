// Trazo · movimiento: muelles, transiciones de lista y gestos
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rubber = (o, dim, c = .55) => (o * dim * c) / (dim + c * Math.abs(o));
const project = (v, d = .99) => (v / 1000) * d / (1 - d);

/* ───────── Muelle interrumpible (amortiguación + respuesta) ───────── */
class Spring {
  constructor(x, draw, { d = 1, r = .36 } = {}) { Object.assign(this, { x, v: 0, t: x, draw, d, r }); }
  to(t, { v, d, r, done } = {}) {
    this.t = t; if (v != null) this.v = v; if (d) this.d = d; if (r) this.r = r; this.done = done;
    if (RM.matches) { this.x = t; this.v = 0; this.draw(t); const f = this.done; this.done = null; f && f(); return this; }
    if (!Spring.live.has(this)) { Spring.live.add(this); if (!Spring.raf) { Spring.last = performance.now(); Spring.raf = requestAnimationFrame(Spring.tick); } }
    return this;
  }
  set(x) { Spring.live.delete(this); this.done = null; this.x = this.t = x; this.v = 0; this.draw(x); return this; }
  step(dt) {
    const w = 2 * Math.PI / this.r, k = w * w, c = 2 * this.d * w;
    for (let n = Math.ceil(dt / .004), h = dt / n; n--;) { this.v += (-k * (this.x - this.t) - c * this.v) * h; this.x += this.v * h; }
    if (Math.abs(this.x - this.t) < this.eps && Math.abs(this.v) < this.eps * 20) { this.x = this.t; this.v = 0; return true; }
  }
  get eps() { return Math.abs(this.t) > 2 || Math.abs(this.x) > 2 ? .3 : .002; }
}
Spring.live = new Set(); Spring.raf = 0;
Spring.tick = now => {
  const dt = clamp((now - Spring.last) / 1000, .001, .05); Spring.last = now; // el reloj del cuadro puede ir por detrás del de entrada
  for (const s of [...Spring.live]) { const end = s.step(dt); s.draw(s.x); if (end) { Spring.live.delete(s); const f = s.done; s.done = null; f && f(); } }
  Spring.raf = Spring.live.size ? requestAnimationFrame(Spring.tick) : 0;
};
// la misma física como curva CSS, para transiciones que nadie agarra
const springCSS = (d, r) => { const s = new Spring(0, () => { }, { d, r }); s.t = 1; const p = [0], T = r * (d < 1 ? 2.1 : 1.5); for (let i = 1; i <= 40; i++) { s.step(T / 40); p.push(+s.x.toFixed(4)); } p[40] = 1; return [`linear(${p.join(',')})`, T]; };
const [EASE, EASE_T] = springCSS(1, .38), [BOUNCE, BOUNCE_T] = springCSS(.74, .4);
document.documentElement.style.setProperty('--ease', EASE); document.documentElement.style.setProperty('--t', EASE_T + 's');
document.documentElement.style.setProperty('--bounce', BOUNCE); document.documentElement.style.setProperty('--tb', BOUNCE_T + 's');
const anim = (el, kf, o = {}) => { if (RM.matches) kf = Object.fromEntries(Object.entries(kf).filter(([k]) => k === 'opacity')); return el.animate(kf, { duration: EASE_T * 1000, easing: EASE, ...o }); };

// el contorno del foco sólo se ve al moverse con teclado
addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.dataset.kb = ''; }, true); addEventListener('pointerdown', () => delete document.documentElement.dataset.kb, true);
function tick() { try { navigator.vibrate && navigator.vibrate(8); } catch (e) { } }

/* ───────── Entradas y salidas de lista ───────── */
const spot = n => { const c = $('.chk > i', n), t = $('.tt, .ed-ti', n), b = n.getBoundingClientRect(); return c && t ? [t.getBoundingClientRect().left - b.left, c.getBoundingClientRect().top - b.top] : null; }; // dónde empieza el título: lo que no debe dar saltos
function capture() {
  const nodes = new Map(), lists = new Map();
  $$('.page:not([hidden]) .list').forEach(l => {
    lists.set(l, { view: l.dataset.view, h: l.offsetHeight });
    $$('[data-k]', l).forEach(n => { const id = n.dataset.id, open = n.classList.contains('open'), o = { p: n.parentNode, prev: n.previousElementSibling, h: n.offsetHeight, l, id, open }; if (id && (open || id === UI.open)) { o.at = spot(n); const cs = getComputedStyle(n); o.m = parseFloat(cs.marginTop) || 0; o.mb = parseFloat(cs.marginBottom) || 0; } nodes.set(n, o); });
  });
  return { nodes, lists };
}
const SNAP_R = .32, [SNAP, SNAP_T] = springCSS(1, SNAP_R);
// una animación de alto interrumpida se corta antes de medir: la siguiente sale del punto exacto en el que iba
const halt = n => { if (!n._an) return; n._an.onfinish = null; n._an.cancel(); n._an = null; n.style.overflow = n.style.clipPath = ''; };
const clip = (n, kf, end, o, card) => { halt(n); if (card) n.style.clipPath = 'inset(-4px 0 0 round 20px)'; else n.style.overflow = 'hidden'; const a = n._an = anim(n, kf, o); a.onfinish = () => { n._an = null; n.style.overflow = n.style.clipPath = ''; end && end(); }; };
// casilla, icono y título crecen o encogen cada uno sobre su sitio, sin moverse
const zoom = (y, open, t) => [['.ed-top .chk > i', '.chk > i', .918, '50% 50%', '50% 50%'], ['.ed-emo:not(.no) > *', '.ti .emo', .935, '50% 50%', '50% 50%'], ['.ed-ti', '.tt', .941, '0 18px', '0 11.5px']].forEach(([e, r, k, oe, or]) => { const x = $(open ? e : r, y); if (!x || e === '.ed-ti' && $('.ed-ti.sm', y.parentNode)) return; x.style.transformOrigin = open ? oe : or; anim(x, { transform: [`scale(${open ? k : 1 / k})`, 'none'] }, t); });
// Abrir o cerrar una tarea: es la misma fila, que cambia de alto mientras un contenido se funde con el otro
function morph(y, n, o) {
  const open = y.classList.contains('open'), h = y._h = y.offsetHeight, cs = getComputedStyle(y), m = parseFloat(cs.marginTop) || 0, mb = parseFloat(cs.marginBottom) || 0, t = { easing: SNAP, duration: SNAP_T * 1000 }; // abrir y cerrar llevan la misma curva: si pasan a la vez, lo de abajo no va y vuelve
  const a = o.at, b = spot(y), dx = a && b ? a[0] - b[0] : 0, dy = a && b ? a[1] - b[1] : 0, body = $(':scope > .ed, :scope > .row-in', y), old = $(':scope > .ed, :scope > .row-in', n);
  clip(y, { height: [o.h + 'px', h + 'px'], marginTop: [o.m + 'px', m + 'px'], marginBottom: [(o.mb || 0) + 'px', mb + 'px'] }, null, t, true);
  if (open) y.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out', pseudoElement: '::before' });
  // casilla y título son los mismos y se deslizan a su sitio; sólo se funde lo que los rodea
  $$(open ? '.ed > :not(.ed-top), .ed-emo.no' : '.me, .rt', body.parentNode).forEach(x => x.animate({ opacity: [0, 1] }, { duration: open ? 240 : 200, easing: 'ease-out' })); $$(open ? '.chk, .ti' : '.ed-top', n).forEach(x => { x.style.visibility = 'hidden'; });
  zoom(y, open, t);
  if (!RM.matches && (Math.abs(dx) > .6 || Math.abs(dy) > .6)) { anim(body, { transform: [`translate(${dx}px,${dy}px)`, 'none'] }, t); old && anim(old, { transform: ['none', `translate(${-dx}px,${-dy}px)`] }, t); }
  halt(n); $$('.was', n).forEach(x => x.remove()); $$('[id]', n).forEach(x => x.removeAttribute('id')); delete n.dataset.k; delete n.dataset.id; n.inert = true; n.classList.add('was'); y.append(n);
  n.animate({ opacity: [1, 0] }, { duration: open ? 110 : 150, easing: 'ease-out', fill: 'forwards' }).onfinish = () => n.remove();
}
function animate(snap) {
  const same = l => l.isConnected && snap.lists.has(l) && snap.lists.get(l).view === l.dataset.view;
  snap.lists.forEach((o, l) => {
    if (!l.isConnected || o.view === l.dataset.view) return;
    const dir = +l.dataset.dir || 0; // la tarjeta toma su tamaño final desde el primer cuadro; sólo se mueve el contenido
    [...l.children].forEach(c => anim(c, { opacity: [0, 1], transform: [`translate3d(${dir * 28}px,0,0)`, 'none'] }));
  });
  if (snap.nodes.size > 260) return;
  const now = $$('.page:not([hidden]) .list').filter(same).flatMap(l => $$('[data-k]', l)), born = new Map(), done = new Set();
  now.forEach(n => { halt(n); if (!snap.nodes.has(n) && n.dataset.id) born.set(n.dataset.id, n); });
  snap.nodes.forEach((o, n) => { const y = o.id && !n.isConnected && born.get(o.id); if (y && y.parentNode === o.p && (o.open || y.classList.contains('open'))) { morph(y, n, o); done.add(y); done.add(n); } });
  snap.nodes.forEach((o, n) => {
    if (done.has(n) || !same(o.l) || !o.h) return;
    if (n.isConnected) {
      if (!n.classList.contains('grp')) { const h = n.offsetHeight; if (Math.abs(h - o.h) > 1) clip(n, { height: [o.h + 'px', h + 'px'] }); }
    } else if (o.p.isConnected && !RM.matches) { // se fue: colapsa en su sitio
      const ref = o.prev && o.prev.parentNode === o.p ? o.prev.nextSibling : o.p.firstChild;
      delete n.dataset.k; n.inert = true; n.style.pointerEvents = 'none'; o.p.insertBefore(n, ref);
      clip(n, { height: [o.h + 'px', '0px'], opacity: n._gone ? [0, 0] : [1, 0, 0] }, () => n.remove()); // la que ya ha salido con el dedo no vuelve a verse
    }
  });
  const fresh = new Set();
  now.forEach(n => {
    if (snap.nodes.has(n) || done.has(n)) return; fresh.add(n);
    if (fresh.has(n.parentNode.closest('[data-k]'))) return;
    clip(n, { height: ['0px', n.offsetHeight + 'px'], opacity: [0, .3, 1] });
  });
}
// Cambios grandes de una página (abrir hueco, guardar, volver): se aplican de golpe y cada pieza recorre su diferencia
// con la misma curva y a la vez. Así nada aparece en un sitio para corregirse después.
function slide(pg, change) {
  const top = n => n.getBoundingClientRect().top, wrap = $('.wrap', pg), kids = () => [...wrap.children], inner = () => $$('.list .row, .list .g-head, .list .d-head, .list .empty', pg), was = new Map(), hs = new Map();
  [...kids(), ...inner()].forEach(n => was.set(n, top(n))); kids().forEach(n => hs.set(n, n.offsetHeight));
  [...was.keys()].forEach(n => { (n._sl || []).forEach(a => a.cancel()); n._sl = []; }); clearTimeout(wrap._mh); wrap.style.minHeight = wrap._min || ''; change();
  const T = { easing: SNAP, duration: SNAP_T * 1000 }, go = (n, kf, o = T) => (n._sl = n._sl || []).push(anim(n, kf, o)), K = kids(), at = new Map([...K, ...inner()].map(n => [n, top(n)])), base = new Map(); let grown = 0;
  wrap.style.minHeight = wrap.offsetHeight + 'px'; wrap._mh = setTimeout(() => { wrap.style.minHeight = wrap._min || ''; }, T.duration + 60); // la página no encoge a mitad de camino: el desplazamiento no salta
  K.forEach(n => {
    if (!was.has(n)) return go(n, { opacity: [0, 1] }, { duration: 220, easing: 'ease-out' });
    const d = was.get(n) - at.get(n) - grown, h = n.offsetHeight, h0 = hs.get(n); base.set(n, d); if (Math.abs(d) > .5) go(n, { transform: [`translateY(${d}px)`, 'none'] });
    if (h !== h0 && $('.list', n)) { grown += h0 - h; go(n, { height: [h0 + 'px', h + 'px'] }); }
  });
  const L = inner(), born = L.findIndex(n => !was.has(n) && n.classList.contains('row')), first = born >= 0 && !L.slice(0, born).some(n => was.has(n) && n.classList.contains('row')); let near = 0;
  L.forEach((n, i) => {
    const P = K.find(k => k.contains(n)), b = base.get(P) || 0, d = was.has(n) ? was.get(n) - at.get(n) - b : null;
    if (first && i <= born) { go(n, { opacity: [0, 1] }, { duration: 170, delay: 70, easing: 'ease-out', fill: 'backwards' }); if (Math.abs(b) > .5) go(n, { transform: [`translateY(${-b}px)`, 'none'] }); return; } // la recién guardada, y su título, quietas en su sitio desde el primer cuadro
    if (d === null) { go(n, { opacity: [0, 1], transform: [`translateY(${near}px)`, 'none'] }); return; }
    near = d; if (Math.abs(d) > .5) go(n, { transform: [`translateY(${d}px)`, 'none'] });
  });
}
// desplazamiento con muelle a la vez que la fila crece; si el dedo toca la página, manda el dedo
// Si al cerrar, plegar o borrar la página queda más corta de lo que estaba bajada, no se recorta de golpe: guarda su alto y baja con la lista
function holdPage() {
  const pg = $$('.page:not([hidden])').filter(p => !p._out).pop(), sc = pg && $('.scroll', pg), wr = sc && $('.wrap', sc); if (!wr || wr._min || !sc.scrollTop) return null;
  const y = sc.scrollTop, h = wr.offsetHeight, rest = sc.scrollHeight - h; clearTimeout(wr._mh);
  const limit = () => { const n = sc.scrollTop; wr.style.minHeight = ''; const m = Math.max(0, wr.offsetHeight - $$('[inert]', wr).reduce((x, e) => x + (e._an && !e.classList.contains('was') ? e.offsetHeight : 0), 0) + rest - sc.clientHeight); wr.style.minHeight = h + 'px'; if (Math.abs(sc.scrollTop - n) > .5) sc.scrollTop = n; return m; };
  wr.style.minHeight = h + 'px';
  return () => {
    if (!wr.isConnected || wr._min) return; const max = limit(); if (y <= max + .5) { wr.style.minHeight = ''; if (Math.abs(sc.scrollTop - y) > .5) sc.scrollTop = y; return; }
    sc.scrollTop = y; glide(sc, max - y, SNAP_R);
    const free = () => { if (!wr.isConnected || wr._min) return; const m = limit(); if (sc.scrollTop > m + 1) { if (!sc._touch) glide(sc, m - sc.scrollTop, SNAP_R); wr._mh = setTimeout(free, 400); } else wr.style.minHeight = ''; }; wr._mh = setTimeout(free, SNAP_T * 1000 + 80);
  };
}
document.addEventListener('touchstart', e => { const s = e.target.closest && e.target.closest('.scroll'); if (s) s._touch = 1; }, { passive: true, capture: true });
['touchend', 'touchcancel'].forEach(k => document.addEventListener(k, e => { if (!e.touches.length) $$('.scroll').forEach(s => { s._touch = 0; }); }, true));
function glide(sc, dy, r = .4) {
  sc._gl && sc._gl();
  const s = new Spring(sc.scrollTop, y => { sc.scrollTop = y; }, { r }), stop = sc._gl = () => { Spring.live.delete(s); sc._gl = null; sc.removeEventListener('touchstart', stop); };
  sc.addEventListener('touchstart', stop, { passive: true }); s.to(sc.scrollTop + dy, { done: stop });
}

/* ───────── Coordinación ───────── */
const G = { busy: 0, wait: [], quietUntil: 0 };
const whenIdle = fn => G.busy ? G.wait.push(fn) : fn();
const release = () => { G.busy = 0; const w = G.wait; G.wait = []; if (w.length) w[w.length - 1](); };
const hush = () => G.quietUntil = performance.now() + 350;
addEventListener('click', e => { if (performance.now() < G.quietUntil && e.isTrusted && e.detail) { e.stopPropagation(); e.preventDefault(); G.quietUntil = 0; } }, true);
class Track { // historial corto para la velocidad al soltar
  constructor() { this.p = []; }
  add(x, y) { const t = performance.now(); this.p.push([t, x, y]); while (this.p.length > 2 && t - this.p[0][0] > 90) this.p.shift(); }
  get v() { const a = this.p[0], b = this.p[this.p.length - 1], dt = b && a ? b[0] - a[0] : 0; return dt < 8 || performance.now() - b[0] > 80 ? [0, 0] : [(b[1] - a[1]) / dt * 1000, (b[2] - a[2]) / dt * 1000]; }
}

/* ───────── Respuesta al tocar ───────── */
// Dentro de lo que se desplaza se espera un instante: si el dedo se mueve es que está desplazando, y nada se marca
let TP = null;
const tapOff = () => { if (!TP) return; clearTimeout(TP.t); TP.el.removeAttribute('data-tap'); TP = null; };
document.addEventListener('pointerdown', e => {
  tapOff(); if (!e.isPrimary || e.button) return; const el = e.target.closest && e.target.closest('button, label, a'); if (!el || el.disabled) return;
  const on = () => el.setAttribute('data-tap', ''); TP = { el, on, x: e.clientX, y: e.clientY, t: 0 };
  if (e.pointerType === 'mouse' || !el.closest('.scroll, .sheet') || el.matches('.sq, .rnd, .chk, .xf-b')) on(); else TP.t = setTimeout(on, 90);
}, true);
document.addEventListener('pointermove', e => { if (TP && Math.hypot(e.clientX - TP.x, e.clientY - TP.y) > 6) tapOff(); }, true);
document.addEventListener('scroll', tapOff, true); document.addEventListener('pointercancel', tapOff, true);
document.addEventListener('pointerup', () => { if (!TP) return; const { el, on, t } = TP; clearTimeout(t); TP = null; on(); setTimeout(() => el.removeAttribute('data-tap'), 110); }, true);

/* ───────── Filas: deslizar, mantener pulsado, arrastrar ───────── */
let R = null; // gesto en curso sobre una fila
const ACT = 76;
function rowSpring(row) { const el = $('.row-in', row); if (!row._x) row._x = new Spring(0, x => { el.style.transform = x ? `translate3d(${x}px,0,0)` : ''; paintSwipe(row, x); if (row._fly && x <= -row.offsetWidth) { const f = row._fly; row._fly = null; f(); } }); return row._x; }
function paintSwipe(row, x) {
  row.classList.toggle('sw', !!x);
  if (!x) { row.dataset.act = ''; return; }
  const W = row.offsetWidth, far = -W * .56, act = x > ACT ? 'done' : x < far ? 'trash' : x < -ACT ? 'when' : '';
  if (R && R.row === row && act !== row.dataset.act && act) tick();
  row.dataset.act = act; row.style.setProperty('--p', clamp(Math.abs(x) / ACT, 0, 1)); row.style.setProperty('--sx', Math.abs(x) + 'px'); row.dataset.side = x > 0 ? 'l' : 'r';
}
document.addEventListener('pointerdown', e => {
  if (e.button || R || !e.isPrimary) return;
  const fab = e.target.closest('.fab'); if (fab) return fabDown(e, fab);
  const inn = e.target.closest('.row-in'); if (!inn || UI.sel) return;
  const row = inn.parentNode; if (row.classList.contains('open') || row.classList.contains('ghost') || row.dataset.fixed || row._fly || row._gone) return;
  const fly = row._x && Spring.live.has(row._x) && Math.abs(row._x.x) > 1; if (fly) row._x.set(row._x.x); // se para donde la tocas
  R = { row, id: row.dataset.id, x0: e.clientX, y0: e.clientY, pid: e.pointerId, mouse: e.pointerType === 'mouse', tr: new Track(), mode: null, fly, base: row._x ? row._x.x : 0 };
  R.tr.add(e.clientX, e.clientY); if (R.mouse) row.classList.add('press'); else R.pt = setTimeout(() => row.classList.add('press'), 90);
  if (!e.target.closest('.chk,.quick')) R.lp = setTimeout(() => R && !R.mode && lift(), 360);
});
document.addEventListener('pointermove', e => {
  if (F && e.pointerId === F.pid) return fabMove(e);
  if (!R || e.pointerId !== R.pid) return;
  const dx = e.clientX - R.x0, dy = e.clientY - R.y0; R.tr.add(e.clientX, e.clientY); R.cx = e.clientX; R.cy = e.clientY;
  if (!R.mode) {
    if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      clearTimeout(R.lp); clearTimeout(R.pt); R.mode = 'swipe'; G.busy = 1; R.x0 += Math.sign(dx) * 9; R.row.classList.remove('press');
      try { R.row.setPointerCapture(R.pid); } catch (_) { }
    } else if (Math.abs(dy) > 9) { if (R.mouse) lift(); else return endRow(true); }
    else return;
  }
  if (R.mode === 'swipe') {
    let x = R.base + e.clientX - R.x0; if (x > ACT * 1.4) x = ACT * 1.4 + rubber(x - ACT * 1.4, 220);
    rowSpring(R.row).set(x);
  } else if (R.mode === 'drag') dragMove();
});
const rowUp = cancel => e => { if (F && e.pointerId === F.pid) return fabUp(cancel); if (R && e.pointerId === R.pid) endRow(cancel); };
document.addEventListener('pointerup', rowUp(false)); document.addEventListener('pointercancel', rowUp(true));
// mientras se arrastra, el dedo manda: la página no se desplaza
document.addEventListener('touchmove', e => { if ((R && (R.mode === 'drag' || R.mode === 'swipe')) || F) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { const row = e.target.closest('.row:not(.open)'); if (!row || UI.sel) return; e.preventDefault(); if (e.pointerType === 'mouse' || !('pointerType' in e)) { if (R) endRow(true); openRowMenu(row.dataset.id, row); } });

function endRow(cancel) {
  const r = R; if (!r) return; R = null; clearTimeout(r.lp); clearTimeout(r.pt); r.row.classList.remove('press');
  if (r.fly && r.mode !== 'swipe') { rowSpring(r.row).to(0); if (!r.mode) { hush(); return; } }
  if (r.mode === 'swipe') {
    hush(); const s = rowSpring(r.row), [vx] = r.tr.v, end = s.x + project(vx, .985), W = r.row.offsetWidth;
    // si el dedo ya volvía, es que se ha arrepentido; un lanzamiento rápido programa, nunca borra
    const back = Math.abs(vx) > 150 && Math.sign(vx) === -Math.sign(s.x);
    let act = cancel || back ? '' : r.row.dataset.act || (Math.abs(s.x) > 34 && end > ACT * 1.3 ? 'done' : Math.abs(s.x) > 34 && end < -ACT * 1.3 ? 'when' : '');
    if (act === 'trash' && Math.abs(vx) > 900 && s.x > -W * .85) act = 'when';
    release();
    if (act === 'trash') { r.row._fly = () => { s.set(-W - 20); r.row._gone = 1; trashTasks([r.id]); if (r.row.isConnected && !r.row.inert) { r.row._gone = 0; s.set(0); } }; s.to(-W * 1.25, { v: vx, r: .3 }); return; }
    s.to(0, { v: vx, d: act ? .82 : 1, r: .36 });
    if (act === 'done') toggleDone(r.id);
    if (act === 'when') pickWhen([r.id]);
  } else if (r.mode === 'drag') { hush(); drop(r, cancel); }
}

/* ───────── Levantar y reordenar ───────── */
function layout(list, sc) { // posiciones en el contenido, inmunes al scroll
  const off = sc.scrollTop - sc.getBoundingClientRect().top;
  return $$('.g-head,.d-head,.row', list).filter(n => n.offsetParent && !n.closest('[inert]')).map(n => { const b = n.getBoundingClientRect(); return { n, top: b.top + off, h: b.height, head: !n.classList.contains('row') }; });
}
function lift() {
  const r = R, row = r.row, list = row.closest('.list'), sc = row.closest('.scroll'); clearTimeout(r.lp);
  tick(); r.mode = 'drag'; G.busy = 1; r.moved = false; r.list = list; r.sc = sc; r.can = list && list.dataset.drop;
  r.items = layout(list, sc); r.i = r.items.findIndex(i => i.n === row); r.to = r.i;
  const me = r.items[r.i]; r.h = me.h; r.top = me.top; r.y0 = r.cy = r.cy ?? r.y0; r.cx = r.cx ?? r.x0; r.lx = r.cx; r.sc0 = sc.scrollTop;
  try { row.setPointerCapture(r.pid); } catch (_) { }
  row.classList.remove('press'); row.classList.add('lift'); document.body.classList.add('dragging');
  r.x = 0; r.y = 0; r.o = new Spring(0, () => paintDrag(r), { r: .3 }); r.s = new Spring(1, () => paintDrag(r), { d: .7, r: .3 }).to(1.03);
  loopScroll(r);
}
const paintDrag = r => { r.row.style.transform = `translate3d(${r.x}px,${r.y + r.o.x}px,0) scale(${r.s.x})`; };
function dragMove() {
  const r = R, dy = r.cy - r.y0, dx = r.cx - r.lx;
  if (Math.hypot(dx, dy) > 6) r.moved = true; if (!r.moved) return;
  r.x = r.can ? rubber(dx, 160, .4) : dx; r.y = dy + r.sc.scrollTop - r.sc0; if (r.day) r.x = dx;
  hoverDay(r); if (r.can) { r.to = r.day ? r.i : slotAt(r); shift(r); }
  paintDrag(r);
}
function hoverDay(r) {
  const el = document.elementsFromPoint(r.cx, r.cy).find(n => n.classList && n.classList.contains('day'));
  if (el !== r.day) { r.day && r.day.classList.remove('over'); r.day = el; el && (el.classList.add('over'), tick()); r.row && r.row.classList.toggle('mini', !!el); r.s && (r.s.to(el ? .6 : 1.03), r.o.to(el ? 50 : 0)); }
}
function slotAt(r) {
  const top = r.top + r.y, bot = top + r.h; let to = r.i;
  r.items.forEach((it, j) => { const mid = it.top + it.h / 2; if (j > r.i && bot > mid) to = Math.max(to, j); if (j < r.i && top < mid) to = Math.min(to, j); });
  return Math.max(to, r.items[0].head ? 1 : 0);
}
function shift(r) {
  if (r.last === r.to) return; if (r.last != null) tick(); r.last = r.to;
  r.items.forEach((it, j) => { if (j === r.i) return; const s = j > r.i && j <= r.to ? -r.h : j < r.i && j >= r.to ? r.h : 0; it.n.style.transition = 'transform .32s var(--ease)'; it.n.style.transform = s ? `translate3d(0,${s}px,0)` : ''; });
}
function loopScroll(r) {
  if (R !== r && F !== r) return;
  const b = r.sc.getBoundingClientRect(), y = r.cy, T = b.top + 90, B = b.bottom - 150;
  const v = y < T ? -(T - y) / 9 : y > B ? (y - B) / 9 : 0;
  if (v && r.moved && !r.day) { const p = r.sc.scrollTop; r.sc.scrollTop += clamp(v, -14, 14); if (r.sc.scrollTop !== p) F === r ? fabPaint() : dragMove(); }
  requestAnimationFrame(() => loopScroll(r));
}
function clean(items) { items.forEach(({ n }) => { n.style.transition = n.style.transform = ''; }); }
function drop(r, cancel) {
  const row = r.row, day = r.day && r.day.dataset.day; r.day && r.day.classList.remove('over');
  const fin = () => { row.classList.remove('lift', 'mini'); document.body.classList.remove('dragging'); row.style.transform = ''; clean(r.items); release(); };
  if (!cancel && day) { // sobre un día: se encoge hacia él
    const o = row.animate({ opacity: [.9, 0], transform: [row.style.transform, row.style.transform + ' scale(.3)'] }, { duration: 160, easing: 'ease-in', fill: 'forwards' });
    o.onfinish = () => { fin(); row._gone = 1; dayPop(day); setWhen([r.id], { when: day }); setTimeout(() => { o.cancel(); if (row.isConnected && !row.inert) row._gone = 0; }, 0); }; return;
  }
  const to = cancel || !r.can ? r.i : r.to, it = r.items[to];
  const Y = to === r.i ? 0 : to > r.i ? it.top + it.h - r.h - r.top : it.top - r.top;
  const [vx, vy] = r.tr.v, sy = new Spring(r.y, v => { r.y = v; paintDrag(r); }, { d: .86, r: .32 }), sx = new Spring(r.x, v => { r.x = v; paintDrag(r); }, { r: .3 });
  r.s.to(1, { d: 1 }); r.o.to(0); sx.to(0, { v: r.moved ? vx * .4 : 0 });
  if (!r.moved && !cancel) openRowMenu(r.id, row);
  sy.to(Y, { v: r.moved ? clamp(vy, -1500, 1500) : 0, done: () => {
    r.s.set(1); r.o.set(0); if (to === r.i) return fin();
    const o = r.items.slice(); o.splice(to, 0, o.splice(r.i, 1)[0]); const nb = neighbours(o, to); flip(r.list, () => { fin(); reorder(r.id, r.list, nb); });
  } });
}
function flip(list, change) {
  const all = () => $$('.g-head,.d-head,.row', list).filter(n => !n.closest('[inert]')), key = n => n.classList.contains('ghost') ? n : n.dataset.id || 'g:' + n.dataset.group, card = list.closest('.main'), h0 = card.offsetHeight, was = new Map(all().map(n => [key(n), n.getBoundingClientRect().top])), T = { easing: SNAP, duration: SNAP_T * 1000 };
  change(); if (!list.isConnected) return; const h1 = card.offsetHeight; if (Math.abs(h1 - h0) > .5) anim(card, { height: [h0 + 'px', h1 + 'px'] }, T);
  all().map(n => [n, was.get(key(n)) - n.getBoundingClientRect().top]).forEach(([n, d]) => Math.abs(d) > .5 && anim(n, { transform: [`translateY(${d}px)`, 'none'] }, T));
}
function neighbours(o, i) { // vecinas dentro del mismo grupo y cabecera que manda
  let h = i; while (h >= 0 && !o[h].head) h--;
  const row = k => o[k] && !o[k].head ? o[k].n.dataset.id : null;
  return { group: h >= 0 ? o[h].n.dataset.group : null, prev: row(i - 1), next: row(i + 1) };
}
function reorder(id, list, { group, prev, next }) {
  const k = list.dataset.drop, f = k === 'day' || k === 'plan' ? 'dord' : 'ord', a = S.tasks[prev], b = S.tasks[next], p = { [f]: between(a, b, f) };
  if (k === 'day' && group != null) { p.slot = group; const t = S.tasks[id]; if (t.time && slotOf(t.time) !== group) p.time = null; if (t.when && t.when < today()) p.when = today(); }
  if (k === 'project') p.heading = group || null;
  if (k === 'plan' && group) p.when = group;
  tx(null, put => put('tasks', id, p), { anim: false });
}
const dayPop = d => { const n = $(`.day[data-day="${d}"] b`); n && anim(n, { transform: ['scale(1.5)', 'none'] }, { easing: BOUNCE, duration: BOUNCE_T * 1000 }); };

/* ───────── Botón + que se puede soltar en la lista ───────── */
let F = null;
function fabDown(e, el) {
  if (!el._s) { el._p = [0, 0, 1]; const dr = i => v => { el._p[i] = v; el.style.transform = `translate3d(${el._p[0]}px,${el._p[1]}px,0) scale(${el._p[2]})`; }; el._s = [new Spring(0, dr(0), { d: .78, r: .42 }), new Spring(0, dr(1), { d: .78, r: .42 }), new Spring(1, dr(2), { d: .7, r: .3 })]; }
  [0, 1].forEach(i => Spring.live.has(el._s[i]) && el._s[i].set(el._p[i]));
  F = { el, pid: e.pointerId, x0: e.clientX - el._p[0], y0: e.clientY - el._p[1], cx: e.clientX, cy: e.clientY, tr: new Track(), moved: false };
  F.tr.add(e.clientX, e.clientY); el._s[2].to(.92); try { el.setPointerCapture(e.pointerId); } catch (_) { }
}
function fabMove(e) {
  F.cx = e.clientX; F.cy = e.clientY; F.tr.add(e.clientX, e.clientY);
  if (!F.moved) {
    const dx = e.clientX - F.x0 - F.el._p[0], dy = e.clientY - F.y0 - F.el._p[1], far = Math.hypot(dx, dy); if (far < 10) return;
    F.x0 += dx * 10 / far; F.y0 += dy * 10 / far; // arranca desde donde está, sin el tirón del umbral
    F.moved = true; G.busy = 1; F.el._s[2].to(1.06); document.body.classList.add('dragging'); F.el.classList.add('fly');
    const pg = $$('.page:not([hidden])').pop(); F.sc = $('.scroll', pg); F.list = $$('.list[data-drop]', pg)[0];
    if (F.list) { F.items = layout(F.list, F.sc); F.h = 46; F.mark = document.createElement('div'); F.mark.className = 'mark'; F.mark.textContent = 'Nueva tarea'; F.list.append(F.mark); }
    if (F.sc) loopScroll(F);
  }
  F.el._s[0].set(e.clientX - F.x0); F.el._s[1].set(e.clientY - F.y0); fabPaint();
}
function fabPaint() {
  hoverDay(F); if (!F.list) return;
  const off = F.sc.scrollTop - F.sc.getBoundingClientRect().top, y = F.cy + off, lb = F.list.getBoundingClientRect();
  let to = F.items.findIndex(i => y < i.top + i.h / 2); if (to < 0) to = F.items.length;
  if (F.items[0] && F.items[0].head) to = Math.max(1, to);
  if (F.day || F.cy < lb.top - 30 || F.cy > lb.bottom + 70) to = -1;
  if (to === F.to) return; if (F.to != null) tick(); F.to = to;
  F.items.forEach((it, j) => { it.n.style.transition = 'transform .32s var(--ease)'; it.n.style.transform = to >= 0 && j >= to ? `translate3d(0,${F.h}px,0)` : ''; });
  F.mark.classList.toggle('on', to >= 0); F.list.style.paddingBottom = to >= 0 ? F.h + 'px' : '';
  if (to >= 0) { const base = F.items[to] ? F.items[to].top : F.items.length ? F.items[to - 1].top + F.items[to - 1].h : lb.top + off; F.mark.style.transform = `translate3d(0,${base - (lb.top + off)}px,0)`; }
}
function fabUp(cancel) {
  const f = F; F = null; const el = f.el, [vx, vy] = f.moved ? f.tr.v : [0, 0];
  el._s[2].to(1); if (!f.moved) { [0, 1].forEach(i => el._p[i] && el._s[i].to(0)); return; } // el toque simple llega como click: así el teclado de iOS se abre y conserva el foco
  hush(); el.classList.remove('fly'); document.body.classList.remove('dragging'); f.day && f.day.classList.remove('over');
  el._s[0].to(0, { v: vx }); el._s[1].to(0, { v: vy });
  let preset = null, at = null;
  if (!cancel && f.day) preset = { when: f.day.dataset.day };
  else if (!cancel && f.list && f.to >= 0) {
    const o = f.items.slice(); o.splice(f.to, 0, { n: { dataset: {} } }); const nb = neighbours(o, f.to), k = f.list.dataset.drop, fld = k === 'day' || k === 'plan' ? 'dord' : 'ord';
    preset = { [fld]: between(S.tasks[nb.prev], S.tasks[nb.next], fld) }; if (k === 'day') preset.slot = nb.group || ''; if (k === 'plan' && nb.group) preset.when = nb.group; if (k === 'project') preset.heading = nb.group || null;
    const i = f.items[f.to] || f.items[f.to - 1]; if (i) at = { n: i.n, end: !f.items[f.to] };
  }
  if (f.items) clean(f.items); if (f.mark) { f.mark.remove(); f.list.style.paddingBottom = ''; } release();
  if (preset) openQuick(preset, at);
}

/* ───────── Páginas apiladas: entrar y volver arrastrando ───────── */
function pageSpring(pg) {
  if (!pg._x) pg._x = new Spring(1, p => { // 1 = fuera por la derecha · 0 = en su sitio
    pg.style.transform = p ? `translate3d(${p * 100}%,0,0)` : ''; const u = pg._out && !topmost(pg) ? null : under(pg); // la que sale no mueve lo de debajo si ya ha entrado otra
    if (u) { u.style.transform = p < 1 ? `translate3d(${(p - 1) * 24}%,0,0)` : ''; u.style.filter = p < 1 ? `brightness(${1 - (1 - p) * .06})` : ''; }
  }, { r: .4 });
  return pg._x;
}
const under = pg => { let u = pg.previousElementSibling; while (u && (u.hidden || u._out || !u.classList.contains('page'))) u = u.previousElementSibling; return u; };
const topmost = pg => !pg.nextElementSibling || !pg.nextElementSibling.classList.contains('page');
const settle = pg => { const u = topmost(pg) && under(pg); if (u) u.style.transform = u.style.filter = ''; };
// La búsqueda no entra deslizándose: su campo ya tiene el foco y, si se moviera, el cursor de iOS se vería primero donde empieza la animación
const still = pg => pg.dataset.page.startsWith('search');
function pushIn(pg) {
  if (pg._in) return; pg._in = 1; if (!still(pg)) return pageSpring(pg).set(1).to(0, { done: () => settle(pg) });
  pageSpring(pg).set(0); settle(pg); anim(pg, { opacity: [0, 1] }, { duration: 200, easing: 'ease-out' });
  $$('.wrap > :not(.find)', pg).forEach(n => anim(n, { transform: ['translateY(-12px)', 'none'] }, { duration: 380 }));
}
function popOut(pg, v = 0) { if (pg._out) return; pg._out = 1; pg.style.pointerEvents = 'none'; const u = under(pg), from = (UI.stack.find(s => s.key === pg.dataset.page) || {}).from; if (u && topmost(pg)) u.inert = false; // lo de debajo responde desde ya
  const fin = () => { settle(pg); UI.stack = UI.stack.filter(s => s.key !== pg.dataset.page); commit({ anim: false }); focusBack(from); };
  if (still(pg) && !v && !pageSpring(pg).x) { const i = $('input', pg); i && i.blur(); anim(pg, { opacity: [1, 0] }, { duration: 170, easing: 'ease-in', fill: 'forwards' }).onfinish = fin; return; }
  pageSpring(pg).to(1, { v, r: .36, done: fin }); }
let P = null;
document.addEventListener('touchstart', e => {
  const pg = e.target.closest && e.target.closest('.page.push'); if (!pg || e.touches.length > 1 || R && R.mode) { P = null; return; }
  const t = e.touches[0], edge = t.clientX - pg.getBoundingClientRect().left < 26;
  if (!edge && e.target.closest('.row,.hs,input,textarea,.seg')) { P = null; return; }
  P = { pg, x0: t.clientX, y0: t.clientY, tr: new Track(), on: false, edge }; P.tr.add(t.clientX, t.clientY);
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!P) return; const t = e.touches[0], dx = t.clientX - P.x0, dy = t.clientY - P.y0; P.tr.add(t.clientX, t.clientY);
  if (!P.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) || dx < -8) { P = null; return; } if (dx < 10) return; P.on = true; P.x0 += 10; P.b = pageSpring(P.pg).x; if (R) { endRow(true); } G.busy = 1; }
  e.preventDefault(); pageSpring(P.pg).set(clamp(P.b + (t.clientX - P.x0) / P.pg.offsetWidth, 0, 1));
}, { passive: false });
const edgeEnd = () => { const p = P; P = null; if (!p || !p.on) return; hush(); release(); const W = p.pg.offsetWidth, s = pageSpring(p.pg), v = p.tr.v[0] / W; if (s.x + project(v) > .5) { if (UI.open) closeTask(); popOut(p.pg, v); } else s.to(0, { v, done: () => settle(p.pg) }); };
document.addEventListener('touchend', edgeEnd); document.addEventListener('touchcancel', edgeEnd);

/* ───────── La app no se amplía ni se sale de sus límites ───────── */
['gesturestart', 'gesturechange'].forEach(k => document.addEventListener(k, e => e.preventDefault(), { passive: false }));
addEventListener('wheel', e => e.ctrlKey && e.preventDefault(), { passive: false });
let T0 = null; document.addEventListener('touchstart', e => { T0 = e.touches[0]; }, { passive: true });
document.addEventListener('touchmove', e => {
  if (!e.cancelable) return; if (e.touches.length > 1) return e.preventDefault();
  const t = e.touches[0]; if (!T0 || Math.abs(t.clientY - T0.clientY) <= Math.abs(t.clientX - T0.clientX)) return;
  // si no hay nada que desplazar, el dedo no arrastra la página entera
  for (let n = e.target; n && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return;
  e.preventDefault();
}, { passive: false });

/* ───────── Tirar hacia abajo para buscar: la página baja con el dedo y la lupa crece en el hueco que deja ───────── */
function pullSearch(sc) {
  if (!sc || sc._pull) return; sc._pull = 1; const inn = $('.wrap', sc), tip = $('.pull', sc.parentNode), GO = 80, D = 520, C = .8; let g = null;
  const s = new Spring(0, y => {
    if (y < .3) y = 0; inn.style.transform = y ? `translate3d(0,${y}px,0)` : ''; tip.style.opacity = clamp((y - 18) / 40, 0, 1);
    tip.style.transform = `translate3d(-50%,${y / 2 - 15}px,0) scale(${.5 + .5 * clamp(y / GO, 0, 1)})`; tip.classList.toggle('on', y > GO && !!g);
  }, { r: .42 });
  const rest = v => s.x && s.to(0, { v });
  sc.addEventListener('touchstart', e => {
    if (sc.scrollTop > 0 || UI.open || UI.sel || e.touches.length > 1 || e.target.closest('textarea,input')) { g = null; return rest(); }
    const x = s.x; if (Spring.live.has(s)) s.set(x); // si aún está volviendo, se agarra donde está
    g = { y: e.touches[0].clientY - x * D / (C * (D - x)), x: e.touches[0].clientX, y0: e.touches[0].clientY, tr: new Track() }; g.tr.add(g.x, g.y0);
  }, { passive: true });
  sc.addEventListener('touchmove', e => {
    if (!g || R && R.mode || F) return; const t = e.touches[0], dy = t.clientY - g.y0, dx = t.clientX - g.x; g.tr.add(t.clientX, t.clientY);
    if (!g.on) { if (dy <= 0 || Math.abs(dx) > dy) { if (Math.abs(dx) + Math.abs(dy) > 3) { g = null; rest(); } return; } g.on = 1; inn.style.willChange = 'transform'; if (R) endRow(true); }
    e.preventDefault(); const was = s.x > GO, o = t.clientY - g.y; s.set(o > 0 ? rubber(o, D, C) : 0); if (was !== s.x > GO) tick();
  }, { passive: false });
  const end = ok => {
    const o = g; g = null; inn.style.willChange = ''; if (!o || !o.on) return rest(); hush(); const y = s.x, v = o.tr.v[1] * .5;
    if (!ok || y <= GO) return rest(v);
    if (!$('.xf', inn)) { openSearch(); return rest(Math.min(v, 0)); } // en Hoy, la página vuelve a su sitio mientras aparece la búsqueda
    // aquí el campo está en la propia página: va a su sitio de una vez, para que el cursor no salte, y lo demás sube con suavidad
    s.set(0); openSearch(); $$(':scope > :not(:has(.xf)), .hi > :not(.xf)', inn).forEach(n => anim(n, { transform: [`translateY(${y}px)`, 'none'] }, { duration: 420 }));
    anim(tip, { opacity: [1, 0], transform: [`translate3d(-50%,${y / 2 - 15}px,0)`, 'translate3d(-50%,-6px,0) scale(.7)'] }, { duration: 220 });
  };
  sc.addEventListener('touchend', () => end(true)); sc.addEventListener('touchcancel', () => end(false));
}

/* ───────── Hojas inferiores ───────── */
function sheetIn(el, scrim, close) {
  const H = () => el.offsetHeight + 40;
  const s = el._y = new Spring(H(), y => { el.style.transform = `translate3d(0,${y}px,0)`; scrim.style.opacity = clamp(1 - y / H(), 0, 1); }, { d: 1, r: .38 });
  s.set(H()).to(0); let g = null;
  const start = (x, y, tgt) => { const b = tgt.closest('.sheet-body'); if (tgt.closest('.hs,input,textarea,select')) return; if (b && b.contains(tgt) && b.scrollTop > 0) return; const fast = Spring.live.has(s) && s.x > 24; if (Spring.live.has(s)) s.set(s.x); g = { x, y, fast, tr: new Track(), base: s.x }; g.tr.add(x, y); }, rest = () => { if (s.x && !el._out) s.to(0); };
  const move = (x, y, e) => {
    if (!g) return; const dy = y - g.y; g.tr.add(x, y);
    if (!g.on) { if (Math.abs(x - g.x) > 10 && Math.abs(x - g.x) > Math.abs(dy)) { g = null; return rest(); } if (Math.abs(dy) < 7) return; const b = $('.sheet-body', el); if (dy < 0 && b && b.scrollHeight > b.clientHeight + 1) { g = null; return rest(); } g.on = 1; g.y = y; return; }
    if (e.cancelable) e.preventDefault(); const p = g.base + y - g.y; s.set(p < 0 ? rubber(p, 300, .3) : p);
  };
  const end = () => { const o = g; g = null; if (!o) return; if (!o.on) { if (o.fast) hush(); return rest(); } hush(); const v = o.tr.v[1]; if (s.x + project(v) > H() * .45) close(v); else s.to(0, { v, d: .85 }); };
  el.addEventListener('touchstart', e => start(e.touches[0].clientX, e.touches[0].clientY, e.target), { passive: true });
  el.addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  const head = $('.sheet-head', el);
  head.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.target.closest('button')) return; head.setPointerCapture(e.pointerId); start(e.clientX, e.clientY, head); });
  head.addEventListener('pointermove', e => e.pointerType === 'mouse' && move(e.clientX, e.clientY, e)); head.addEventListener('pointerup', e => e.pointerType === 'mouse' && end());
}
/* ───────── Tarjeta emergente: sale del punto que se ha tocado ───────── */
let lastTap = null; document.addEventListener('pointerdown', e => { lastTap = [e.clientX, e.clientY]; }, true);
function popInCard(el, scrim) {
  const b = el.getBoundingClientRect(); if (lastTap) el.style.transformOrigin = `${clamp(lastTap[0] - b.left, 0, b.width)}px ${clamp(lastTap[1] - b.top, 0, b.height)}px`; el._sc = scrim;
  scrim.animate({ opacity: [0, 1] }, { duration: 240, easing: 'ease-out' }); el.animate({ opacity: [0, 1] }, { duration: 140, easing: 'ease-out' }); anim(el, { transform: ['scale(.82)', 'none'] }, { duration: 420 });
}
function popOutCard(el, v, done) { // sale desde donde esté, aunque aún estuviera entrando
  el.style.pointerEvents = 'none'; const o = { duration: 170, easing: 'ease-in', fill: 'forwards' }, now = n => { const c = getComputedStyle(n), a = +c.opacity, t = c.transform; n.getAnimations().forEach(x => x.cancel()); return [a, t]; }, [a, t] = now(el), [b] = now(el._sc);
  el._sc.animate({ opacity: [b, 0] }, o); el.animate(RM.matches ? { opacity: [a, 0] } : { opacity: [a, 0], transform: [t, 'scale(.92)'] }, o).onfinish = done;
}
function sheetOut(el, v, done) { if (el._out) return; el._out = 1; el.style.pointerEvents = 'none'; el._y.to(el.offsetHeight + 40, { v: v || 0, d: 1, r: .32, done }); }
