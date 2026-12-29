// Trazo · piezas de interfaz y páginas
'use strict';
const { h, html, render, useState, useEffect, useLayoutEffect, useRef, useMemo } = htmPreact;
const UI = { tab: 'hoy', stack: [], day: today(), dir: 0, seg: 'todo', open: null, sheets: [], card: null, menu: null, toast: null, sel: null, edit: null, linger: new Map(), folded: {} };
const root = document.getElementById('app');
let booted = false;
// lo que dice que una zona está vacía se centra en ella: entre lo último que hay encima y la barra de abajo
const offY = n => { let y = 0; for (; n; n = n.offsetParent) y += n.offsetTop; return y; }; // posición sin contar animaciones
function center() {
  $$('.page:not([hidden])').forEach(pg => {
    const wr = $('.wrap', pg), sc = $('.scroll', pg); if (!wr) return;
    const e = $$('.empty', wr).find(n => { const x = n.closest('[inert]'); return !x || !wr.contains(x); }), alone = e && (() => { for (let n = e; n !== wr; n = n.parentElement) for (let s = n.nextElementSibling; s; s = s.nextElementSibling) if (!s.inert && s.offsetHeight) return false; return true; })();
    if (!alone) { if (wr._pad) wr._pad = wr.style.paddingBottom = ''; return; }
    const H = sc.clientHeight, nav = $('.nav'), floor = Math.min(nav && nav.offsetHeight ? nav.offsetTop + nav.firstElementChild.offsetTop : H, window.visualViewport && visualViewport.height < innerHeight - 120 ? visualViewport.height - 8 : H);
    const y = offY(e) - offY(sc); e.style.minHeight = Math.max(0, floor - y) + 'px';
    wr._pad = 1; wr.style.paddingBottom = '0px'; const rest = offY(wr) + wr.offsetHeight - offY(e) - e.offsetHeight; wr.style.paddingBottom = Math.max(0, H - floor - rest) + 'px';
  });
}
function commit({ anim: a = true } = {}) { const s = a && booted ? capture() : null, keep = s && holdPage(); render(html`<${App} />`, root); fitAll(); center(); keep && keep(); if (s) animate(s); const r = UI.open && $('.page:not([hidden]) .row.open'); if (UI.open && !r && booted) { UI.open = UI.hold = null; return commit({ anim: a }); } if (r && r._eh && !G.busy && $('.ed', r).offsetHeight > r._eh + 2) seeOpen(r); }
const go = (patch, o) => { Object.assign(UI, patch); commit(o); };

const Ic = ({ n, s = 20, w = 1.75, c = '' }) => html`<svg class=${'ic ' + c} width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n] || '' }}></svg>`;
const Tri = () => html`<svg class="tri" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.2 3.6h7.6c.6 0 .9.7.5 1.1L6.6 8.8a.8.8 0 0 1-1.2 0L1.7 4.7c-.4-.4-.1-1.1.5-1.1z" fill="currentColor"/></svg>`;
// un icono se guarda como «:nombre»; un emoji, tal cual
const NAVG = { ':nav-hoy': 0, ':nav-proyectos': 1, ':nav-ajustes': 2 }, GLYPH = new Map(GLYPH_SETS.flatMap(([, L]) => L.map(([n, , d]) => [':' + n, d])));
function em1(e) {
  if (!e || e[0] !== ':') return e;
  const nav = e in NAVG, d = nav ? NAV[NAVG[e]][2] : GLYPH.get(e);
  return d ? html`<svg class="gl" viewBox=${NAVG[e] === 2 ? '0 0 24 24' : nav ? '1.5 1.5 21 21' : '0 0 256 256'} fill="currentColor" fill-rule=${nav ? 'evenodd' : null} aria-hidden="true"><path d=${d} /></svg>` : '';
}
const TINT = ['#e4e4e4', '#d8f3dc', '#dedcfb', '#cfd5fb', '#fde2d3', '#fff0b8', '#fbd9e6', '#cdeef2'];
// un título que al ampliarse saltaría a otra línea se queda a su tamaño, para que las palabras no cambien de sitio
const snug = el => { const n = (l, p) => Math.round((el.scrollHeight - p) / l), a = n(24, 12); if (a < 2) return; el.classList.add('sm'); if (n(23, 12.5) >= a) el.classList.remove('sm'); };
const fit = el => { if (!el) return; el.style.height = 'auto'; if (!el._sn && el.classList.contains('ed-ti')) { el._sn = 1; snug(el); } el.style.height = el.scrollHeight + 'px'; };
// las cajas de texto se miden cuando ya están en el documento
const toFit = new Set(), later = new Set(), fitAll = () => { toFit.forEach(e => e.isConnected && fit(e)); toFit.clear(); const L = [...later]; later.clear(); L.forEach(f => f()); };
const once = (v, after) => el => { if (!el || el._i) return; el._i = 1; el.value = v; toFit.add(el); requestAnimationFrame(fitAll); after && later.add(() => after(el)); };

/* ───────── Selector con pulgar deslizante (segmentos y barra) ───────── */
function Seg({ items, value, onPick, cls = '', label }) {
  const box = useRef(), th = useRef(), sp = useRef(), drag = useRef();
  const place = (id, jump) => {
    const b = $(`[data-v="${id}"]`, box.current); if (!b || !b.offsetWidth) return;
    if (!sp.current) { const st = { l: 0, r: 0, k: 1 }, dr = k => v => { st[k] = v; const e = th.current; if (e) { e.style.transform = `translate3d(${st.l}px,0,0) scale(${st.k})`; e.style.width = Math.max(0, st.r - st.l) + 'px'; } }; sp.current = [new Spring(0, dr('l')), new Spring(0, dr('r')), new Spring(1, dr('k'), { d: .7, r: .3 })]; jump = true; }
    // cada borde tiene su muelle: el de delante corre más, así la burbuja se estira al salir y se recoge al llegar
    const [l, r] = sp.current, L = b.offsetLeft, R = L + b.offsetWidth;
    if (jump) { l.set(L); r.set(R); } else if (l.t !== L || r.t !== R) { const fwd = L > l.x; l.to(L, { d: .88, r: fwd ? .46 : .32 }); r.to(R, { d: .88, r: fwd ? .32 : .46 }); }
    $$('[data-v]', box.current).forEach(n => n.classList.toggle('hot', n === b));
  };
  const cur = useRef(); cur.current = value;
  useLayoutEffect(() => place(value));
  // sólo se recoloca de golpe si de verdad cambia el ancho (giro, letra), nunca al elegir
  useEffect(() => { let w = box.current.offsetWidth; const f = () => { if (box.current) place(cur.current, true); }, ro = new ResizeObserver(() => { const n = box.current ? box.current.offsetWidth : w; if (n !== w) { w = n; f(); } }); ro.observe(box.current); document.fonts && document.fonts.ready.then(f); return () => ro.disconnect(); }, []);
  const at = e => { const L = $$('[data-v]', box.current); return (L.find(b => { const r = b.getBoundingClientRect(); return e.clientX < r.right; }) || L[L.length - 1]).dataset.v; };
  return html`<div class=${'seg ' + cls} role="tablist" aria-label=${label} ref=${box}
    onPointerDown=${e => { if (e.button) return; drag.current = at(e); box.current.setPointerCapture(e.pointerId); place(drag.current); sp.current && sp.current[2].to(1.04); }}
    onPointerMove=${e => { if (!drag.current) return; const v = at(e); if (v !== drag.current) { drag.current = v; tick(); place(v); } }}
    onPointerUp=${e => { const v = drag.current; drag.current = null; sp.current && sp.current[2].to(1); if (v) { hush(); onPick(v); } }}
    onPointerCancel=${() => { drag.current = null; sp.current && sp.current[2].to(1); place(value); }}>
    <i class="thumb" ref=${th}></i>
    ${items.map(i => html`<button key=${i.id} data-v=${i.id} role="tab" aria-selected=${i.id === value} onClick=${() => onPick(i.id)}>${i.svg || html`<${Ic} n=${i.icon} s=${i.s || 16} w=${2} />`}<span data-t=${i.label}>${i.label}</span>${i.n ? html`<em>${i.n}</em>` : ''}</button>`)}
  </div>`;
}
const Switch = ({ on, onFlip, label }) => html`<button class=${'sw-t' + (on ? ' on' : '')} role="switch" aria-checked=${!!on} aria-label=${label} onClick=${() => { tick(); onFlip(!on); }}><i></i></button>`;

/* ───────── Casilla: conserva su forma al completar ───────── */
// Casilla: el contorno es un trazo, así mide lo mismo en los lados y en las esquinas
const BW = 2, BR = 5.25, Box = ({ round }) => html`<i><svg viewBox="0 0 15 15"><rect x=${BW / 2} y=${BW / 2} width=${15 - BW} height=${15 - BW} rx=${round ? 7.5 - BW / 2 : BR - BW / 2} /><path d="M5.5 12.6l4.2 4.2L18.6 7.6" transform="translate(2.25 2.25) scale(.4375)" pathLength="1" /></svg></i>`;
const Chk = ({ on, onTap, label, cls = '' }) => html`<button class=${'chk ' + cls + (on ? ' on' : '')} role="checkbox" aria-checked=${!!on} aria-label=${label} onClick=${e => { e.stopPropagation(); onTap(); }}><${Box} round=${/round/.test(cls)} /></button>`;

/* ───────── Fila de tarea ───────── */
const whereOf = t => (S.projects[t.project] || S.areas[t.area] || {}).title || '';
function metaOf(t, ctx) {
  const m = [];
  if (t.check && t.check.length) m.push(html`<span class="mi"><${Ic} n="list-checks" s=${13} w=${2} />${t.check.filter(c => c.d).length}/${t.check.length}</span>`);
  (t.tags || []).forEach(g => m.push(html`<span class="hash">#${g}</span>`));
  return m;
}
// el día del que viene («Ayer», «24 dic») va a la derecha, con la hora y el límite
const sinceOf = (t, ctx) => !ctx.date && ctx.day && t.when && t.when < today() && (!t.done || UI.linger.has(t.id)) ? relDay(t.when) : '';
function Due({ d, done, on }) { const n = diffDays(d, today()); return html`<span class=${'due' + (n < 0 && !done ? ' late' : n === 0 && !done ? ' now' : '')}><${Ic} n="flag" s=${13} w=${2} />${on === d ? 'Límite' : n === 0 ? 'Hoy' : relDay(d)}</span>`; }
// ancho real de un texto con la letra de la app: decide si algo cabe a la derecha o baja a la segunda línea
const inkCtx = document.createElement('canvas').getContext('2d'), inkMem = new Map();
function inkW(s, size, w = 400, ls = 0) { const k = w + '/' + size + s; let x = inkMem.get(k); if (x == null) { if (inkMem.size > 1500) inkMem.clear(); inkCtx.font = `${w} ${size}px ${getComputedStyle(document.body).fontFamily}`; inkMem.set(k, x = inkCtx.measureText(s).width + s.length * ls); } return x; }
document.fonts && document.fonts.ready.then(() => { inkMem.clear(); booted && whenIdle(() => commit({ anim: false })); });
function Row({ t, ctx = {}, g = '' }) {
  if (UI.open === t.id && !ctx.ghost && !ctx.trash) return html`<${Editor} key=${t.id} t=${t} g=${g} />`;
  const em = emojiOf(t), place = ctx.where ? whereOf(t) : '', meta = metaOf(t, ctx), time = [ctx.date && t.when ? relDay(t.when) : '', ctx.done && t.done ? pad(new Date(t.done).getHours()) + ':' + pad(new Date(t.done).getMinutes()) : t.time || ''].filter(Boolean).join(', '), due = t.due && !ctx.ghost && !(ctx.done && t.done) ? t.due : null, since = sinceOf(t, ctx), rep = t.repeat && !ctx.ghost;
  // lo de la derecha se queda ahí sólo si el título cabe entero en su línea; si no, baja: primero el proyecto y luego la hora y el límite
  const room = Math.min(innerWidth, 620) - (innerWidth < 375 ? 24 : 32) - 78 - (em ? 23 : 0) - (ctx.quick ? 34 : 0), T = inkW(t.title || 'Sin título', 16, 400, -.176) + (rep ? 19 : 0) + (t.notes ? 19 : 0), side = [since && inkW(since, 14), time && inkW(time, 14), due && inkW(ctx.on === due ? 'Límite' : relDay(due), 14, 520) + 17].filter(Boolean);
  const rt = side.length ? side.reduce((a, b) => a + b + 7, 1) : 0, down = place && T + rt + 24 + Math.min(inkW(place, 12.5), 134) > room, low = (since || time || due) && T + rt > room, tm = html`${since ? html`<span>${since}</span>` : ''}${time ? html`<span>${time}</span>` : ''}`, du = due ? html`<${Due} d=${due} done=${t.done} on=${ctx.on} />` : '';
  if (low) meta.unshift(tm, du);
  if (down) meta.push(html`<span class="in-p">${place}</span>`);
  const sel = UI.sel && UI.sel.has(t.id);
  const tap = () => { if (ctx.trash) return trashMenu(t, 'tasks'); if (ctx.ghost) return toast(`Se repite: ${repLabel(t.repeat).toLowerCase()}`); if (UI.sel) { sel ? UI.sel.delete(t.id) : UI.sel.add(t.id); tick(); return commit({ anim: false }); } openTask(t.id); };
  const say = [t.title || 'Sin título', since && 'desde ' + (since === 'Ayer' ? '' : 'el ') + since.toLowerCase(), time, due && (due < today() && !t.done ? 'atrasada, límite ' : 'límite ') + relDay(due, true).toLowerCase(), place && 'en ' + place, t.repeat && 'se repite', t.notes && 'con notas', t.check && t.check.length && `${t.check.filter(c => c.d).length} de ${t.check.length} pasos`, ...(t.tags || []).map(g => 'etiqueta ' + g)].filter(Boolean).join(', ');
  return html`<div class=${'row' + (t.done ? ' done' : '') + (ctx.ghost ? ' ghost' : '') + (sel ? ' sel' : '')} data-id=${t.id} data-k=${ctx.ghost ? null : 'r'} data-fixed=${ctx.trash ? 1 : null}>
    <div class="row-bg" aria-hidden="true"><span class="a-done"><${Ic} n="check" s=${18} w=${2.6} /></span><span class="a-when"><${Ic} n="calendar-days" s=${18} w=${2} /></span><span class="a-trash"><${Ic} n="trash-2" s=${18} w=${2} /></span></div>
    <div class="row-in" onClick=${e => { e.stopPropagation(); tap(); }}>
      ${UI.sel && !ctx.ghost ? html`<span aria-hidden="true" class=${'chk pick' + (sel ? ' on' : '')}><${Box} round /></span>` : ctx.ghost ? html`<span class="chk"><${Ic} n="repeat" s=${15} w=${2} /></span>` : html`<${Chk} on=${t.done} cls=${ctx.round ? 'round' : ''} label=${'Completar ' + t.title} onTap=${() => ctx.trash ? trashMenu(t, 'tasks') : toggleDone(t.id)} />`}
      <div class="tx" role=${UI.sel && !ctx.ghost ? 'checkbox' : 'button'} aria-checked=${UI.sel && !ctx.ghost ? !!sel : null} aria-label=${say} tabindex="0" onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); tap(); } if (e.key === ' ') { e.preventDefault(); toggleDone(t.id); } }}><div class="ti">${em ? html`<span class="emo">${em1(em)}</span>` : ''}<span class="tt"><span>${t.title || 'Sin título'}</span>${rep || t.notes ? html`<span class="tk" aria-hidden="true">${rep ? html`<${Ic} n="repeat" s=${13} w=${2} />` : ''}${t.notes ? html`<${Ic} n="list" s=${13} w=${2} />` : ''}</span>` : ''}</span></div>${meta.length ? html`<div class=${'me' + (em ? ' in' : '')}>${meta}</div>` : ''}</div>
      <div class="rt" aria-hidden="true">${low ? '' : tm}${low ? '' : du}</div>${place && !down ? html`<span class="ptag" aria-hidden="true">${place}</span>` : ''}
      ${ctx.quick && !t.done && !UI.sel ? html`<button class="quick" aria-label=${'Pasar a ' + relDay(ctx.quick, true)} onClick=${e => { e.stopPropagation(); dayPop(ctx.quick); setWhen([t.id], { when: ctx.quick }); }}><${Ic} n="plus" s=${16} w=${2.2} /></button>` : ''}
    </div></div>`;
}

/* ───────── Tarea abierta en su sitio ───────── */
function openTask(id) {
  if (UI.open) closeTask(false); UI.open = id; UI.hold = hold(S.tasks[id]); UI.was = S.tasks[id].title; commit(); const r = $('.page:not([hidden]) .row.open'); if (!r) return;
  seeOpen(r); r.focus({ preventScroll: true });
}
// si la tarea abierta no cabe, la página la acompaña: al desplegarse y cuando crece (una fecha, un paso…)
function seeOpen(r) {
  r._eh = $('.ed', r).offsetHeight;
  const sc = r.closest('.scroll'), s = sc.getBoundingClientRect(), rows = $$('.row', r.closest('.list')), up = rows.slice(0, rows.indexOf(r)).reduce((n, x) => n + (x._an && x._h ? x._h - x.offsetHeight : 0), 0);
  const top = r.getBoundingClientRect().top + up, end = top + r._eh; if (end > s.bottom - 92) glide(sc, Math.min(end - s.bottom + 104, top - s.top - 90));
}
function closeTask(c = true) {
  const id = UI.open; if (!id) return; UI.open = null; const t = S.tasks[id];
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (t) {
    const m = t.title.match(LEAD), ch = (t.check || []).filter(x => x.t.trim()); let p = {};
    if (m && t.title.length > m[0].length) p = { title: t.title.slice(m[0].length), emoji: m[1] };
    if (!t.title.trim() && UI.was) p.title = UI.was; // un título vaciado sin querer no se pierde
    if (ch.length !== (t.check || []).length) p.check = ch;
    if (Object.keys(p).length) { S.tasks[id] = { ...t, ...p }; touch('tasks/' + id); }
  }
  const h = UI.hold, n = S.tasks[id]; UI.hold = null; const gone = h && n && !n.done && !n.trash && !inView(id); c && commit(); if (c) { const b = $(`.page:not([hidden]) [data-id="${id}"]:not([inert]) .tx`); b && document.activeElement === document.body && b.focus({ preventScroll: true }); }
  // si al cerrarla se va a otra lista, se dice adónde y se puede deshacer, se cierre como se cierre
  if (gone) {
    const to = S.projects[n.project] || S.areas[n.area], moved = n.when === h.when && !!n.some === !!h.some;
    const say = () => toast(moved ? 'Movida a ' + (to ? to.title : 'Entrada') : n.when ? cap(para(n.when)) : cap(placeOf(n)), () => { const o = {}; Object.keys(h).forEach(k => { if (k !== 'ord' && k !== 'dord' || S.tasks[id][k] !== h[k]) o[k] = h[k]; }); S.tasks[id] = { ...S.tasks[id], ...o }; touch('tasks/' + id); commit(); });
    c ? say() : setTimeout(say);
  }
}
// ¿sigue la tarea en la lista que se está viendo?
function inView(id) {
  const p = topOf(), L = p ? p.type === 'project' ? Q.project(p.id) : p.type === 'area' ? Q.area(p.id) : p.type !== 'search' && Q[p.type] ? Q[p.type]() : null : UI.tab !== 'hoy' ? null : UI.seg === 'todo' ? Q.day(UI.day) : UI.seg === 'loose' ? Q.loose() : Q.doneOn(UI.day);
  return !L || L.some(t => t.id === id);
}
const editTask = (id, p, c) => { S.tasks[id] = { ...S.tasks[id], ...p }; touch('tasks/' + id); if (c) commit(); };
const remOf = n => (n < 60 ? n + ' min' : n / 60 + ' h') + ' antes';
const chipsOf = t => {
  const c = [], p = S.projects[t.project], a = S.areas[t.area];
  if (t.when || t.some) c.push({ k: 'when', icon: t.some ? 'archive' : 'calendar-days', label: t.some ? 'Algún día' : relDay(t.when, true) + (t.time ? ', ' + t.time + (t.rem > 0 ? ' · aviso ' + remOf(t.rem) : '') : t.slot ? ', ' + SLOTS.find(s => s.id === t.slot).short.toLowerCase() : '') });
  if (t.repeat) c.push({ k: 'when', icon: 'repeat', label: repLabel(t.repeat) });
  if (t.due) c.push({ k: 'due', icon: 'flag', label: 'Límite ' + relDay(t.due).toLowerCase(), late: t.due < today() });
  if (p || a) { const hd = p && t.heading && p.headings.find(x => x.id === t.heading); c.push({ k: 'move', emo: icoOf(p || a, !p), label: (p || a).title + (hd ? ' · ' + hd.title : '') }); }
  (t.tags || []).forEach(g => c.push({ k: 'tags', icon: 'tag', label: g }));
  return c;
};
const step = (el, v) => { if (!el || el._i) return; el._i = 1; el.value = v; toFit.add(el); requestAnimationFrame(fitAll); };
function Editor({ t, g }) {
  const id = t.id, up = (p, c) => editTask(id, p, c), nowCheck = useRef(null);
  const check = t.check || [];
  const addCheck = after => { const n = { id: uid(), t: '', d: false }, L = check.slice(); L.splice(after == null ? L.length : after + 1, 0, n); nowCheck.current = n.id; up({ check: L }, true); };
  const acts = { when: () => pickWhen([id]), due: () => pickDue(t.due, d => up({ due: d }, true)), move: () => pickMove([id]), tags: () => pickTags(t.tags, v => up({ tags: v }, true)) };
  const em = emojiOf(t), emo = html`<button class=${'ed-emo' + (em ? '' : ' no')} aria-label="Cambiar emoji" onClick=${() => pickEmoji(e => up({ emoji: e || '-' }, true), true, S.tasks[id].title, emojiOf(S.tasks[id]))}>${em1(em) || html`<${Ic} n="smile" s=${18} />`}</button>`;
  return html`<div class=${'row open' + (t.done ? ' done' : '')} data-id=${id} data-k="r" role="group" tabindex="-1" aria-label=${t.title || 'Tarea'}><div class="ed">
    <div class="ed-top"><${Chk} on=${t.done} label="Completar" onTap=${() => { UI.open = null; toggleDone(id); }} />
      ${em ? emo : ''}
      <textarea class="ed-ti" rows="1" id=${'ti-' + id} aria-label="Título" placeholder="Nueva tarea" enterkeyhint="done" ref=${once(t.title)} onInput=${e => { fit(e.target); up({ title: e.target.value.replace(/\n/g, ' ') }); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); closeTask(); } }}></textarea></div>
    <div class="ed-nr"><textarea class="ed-no" rows="1" id=${'no-' + id} aria-label="Notas" placeholder="Notas" ref=${once(t.notes)} onInput=${e => { fit(e.target); up({ notes: e.target.value }); }}></textarea>${em ? '' : emo}</div>
    ${check.length ? html`<div class="ed-ck">${check.map((c, i) => html`<div key=${c.id} class=${'ck' + (c.d ? ' on' : '')}><${Chk} cls="round sm" on=${c.d} label=${c.t} onTap=${() => { tick(); up({ check: check.map(x => x === c ? { ...x, d: !x.d } : x) }, true); }} />
      <textarea rows="1" aria-label="Paso" placeholder="Paso" enterkeyhint="next" ref=${el => { step(el, c.t); if (el && nowCheck.current === c.id) { nowCheck.current = null; later.add(() => el.focus({ preventScroll: true })); } }} onInput=${e => { fit(e.target); c.t = e.target.value.replace(/\n/g, ' '); up({ check: check.map(x => x.id === c.id ? { ...x, t: c.t } : x) }); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); e.target.value ? addCheck(i) : e.target.blur(); } if (e.key === 'Backspace' && !e.target.value) { e.preventDefault(); const pr = check[i - 1]; nowCheck.current = pr && pr.id; up({ check: check.filter(x => x.id !== c.id) }, true); } }}></textarea></div>`)}
      <button class="ck-add" onClick=${() => addCheck()}><${Ic} n="plus" s=${15} w=${2} />Añadir paso</button></div>` : ''}
    <${Chips} list=${chipsOf(t)} onTap=${k => acts[k]()} />
    <div class="ed-bar t-bar"><button aria-label="Programar" onClick=${acts.when}><${Ic} n="calendar-days" s=${16} w=${2} /></button><button aria-label="Fecha límite" onClick=${acts.due}><${Ic} n="flag" s=${16} w=${2} /></button><button aria-label="Lista de pasos" onClick=${() => addCheck()}><${Ic} n="list-checks" s=${16} w=${2} /></button><button aria-label="Etiquetas" onClick=${acts.tags}><${Ic} n="tag" s=${16} w=${2} /></button><button aria-label="Mover" onClick=${acts.move}><${Ic} n="folder" s=${16} w=${2} /></button><s></s><button aria-label="Más" onClick=${e => openRowMenu(id, e.currentTarget)}><${Ic} n="ellipsis" s=${16} w=${2} /></button><button class="ok" onClick=${() => closeTask()}>Listo</button></div>
  </div></div>`;
}
const Chips = ({ list, onTap, onKill }) => list.length ? html`<div class="chips">${list.map((c, i) => html`<button key=${c.k + c.label} class=${'chip' + (c.late ? ' late' : '') + (c.auto ? ' auto' : '')} aria-label=${c.auto ? 'Quitar ' + c.label : null} onClick=${() => onTap(c.k, c)}>${c.emo ? html`<span class="emo">${em1(c.emo)}</span>` : html`<${Ic} n=${c.icon} s=${14} w=${2} />`}<span class="cl">${c.label}</span>${c.auto ? html`<${Ic} n="x" s=${12} w=${2.4} />` : ''}</button>`)}</div>` : '';

/* ───────── Grupos y listas ───────── */
const fold = k => { UI.folded[k] = !UI.folded[k]; try { localStorage.setItem('trazo:folded', JSON.stringify(UI.folded)); } catch (e) { } commit(); };
function Group({ k, title, group, n, rows, extra, sub }) {
  const f = UI.folded[k];
  return html`<div class=${'grp' + (f ? ' folded' : '')} data-k="g" key=${k}>${title != null ? html`<div class="g-head" data-group=${group ?? ''}><button class="g-t" aria-expanded=${!f} onClick=${() => fold(k)}><${Tri} />${title}${f && rows.length ? html`<em>${rows.length}</em>` : ''}</button>${extra || ''}</div>` : ''}${f ? '' : rows}</div>`;
}
const Rows = (L, ctx, g) => L.map(t => html`<${Row} key=${t.id} t=${S.tasks[t.id] || t} ctx=${ctx} g=${g} />`);
const Empty = ({ big, small, act, onAct, full }) => html`<div class="empty" data-k="g"><svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" stroke-width="5" pathLength="60" stroke-dasharray=${full ? '10 2' : '6 4'} transform="rotate(-88 32 32)" /></svg><p class="serif">${big}</p>${small ? html`<p>${small}</p>` : ''}${act ? html`<button class="pillb" onClick=${onAct}>${act}</button>` : ''}</div>`;

/* ───────── Hoy ───────── */
function setDay(d) {
  if (UI.open) closeTask(false); const T = today(); homeWeek(d); if (d === UI.day) { return; }
  const seg = d < T ? 'done' : UI.day < T ? 'todo' : UI.seg; go({ dir: d > UI.day ? 1 : -1, day: d, seg });
}
// si la tira se ha ido a otra semana, vuelve a la del día elegido
function homeWeek(d = UI.day) { const el = $('.strip'), b = el && $(`[data-day="${d}"]`, el); if (!b || !el.offsetWidth) return; const x = Math.floor((b.offsetLeft + 2) / el.offsetWidth) * el.offsetWidth; if (Math.abs(el.scrollLeft - x) > 2) el.scrollTo({ left: x, behavior: RM.matches ? 'instant' : 'smooth' }); }
function WeekStrip() {
  const mark = () => { const el = ref.current; if (!el || !el.offsetWidth) return; const v = Math.round(el.scrollLeft / el.offsetWidth); if (el._v === v) return; el._v = v; $$('.day', el).forEach((n, j) => { n.inert = Math.abs(Math.floor(j / 7) - v) > 1; }); };
  const ref = useRef(), T = today(), w0 = useMemo(() => addDays(weekStart(T), -28), [T, S.settings.weekStart]), N = 31;
  const days = useMemo(() => Array.from({ length: N * 7 }, (_, i) => addDays(w0, i)), [w0]);
  const i = diffDays(UI.day, w0), wk = Math.floor(i / 7), first = useRef(true);
  const cnt = {}; openTasks().forEach(t => { const d = t.when || t.due; if (d) cnt[d < T ? T : d] = 1; });
  const wk0 = useRef(wk);
  // al cambiar de semana la burbuja ya está en su día y sólo se mueve la tira
  useLayoutEffect(() => { if (wk0.current === wk) return; wk0.current = wk; const n = $('.day-th', ref.current); n.style.transition = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => { n.style.transition = ''; })); }, [wk]);
  useLayoutEffect(() => { const el = ref.current, x = wk * el.offsetWidth; if (!el.offsetWidth || Math.abs(el.scrollLeft - x) < 2) { first.current = !el.offsetWidth; return mark(); } el.scrollTo({ left: x, behavior: first.current || RM.matches ? 'instant' : 'smooth' }); first.current = false; mark(); }, [wk, w0]);
  useEffect(() => { let W = ref.current.offsetWidth; const ro = new ResizeObserver(() => { const el = ref.current; if (el && el.offsetWidth !== W) { W = el.offsetWidth; el.scrollTo({ left: Math.floor(diffDays(UI.day, w0) / 7) * W, behavior: 'instant' }); } }); ro.observe(ref.current); return () => ro.disconnect(); }, [w0]);
  // sólo se repinta si cambia el día elegido o en qué días hay tareas
  const mon = +T.slice(5, 7), btns = useMemo(() => days.map((d, j) => { const x = D(d), m1 = x.getDate() === 1 || j % 7 === 0 && x.getMonth() + 1 !== mon && x.getDate() < 26; return html`<button key=${d} class=${'day' + (d === UI.day ? ' on' : '') + (d === T ? ' today' : '') + (d < T ? ' past' : '')} data-day=${d} aria-label=${`${WD[x.getDay()]} ${x.getDate()} de ${MO[x.getMonth()]}`} aria-pressed=${d === UI.day} style=${`width:${100 / N / 7}%`} onClick=${() => setDay(d)}>${m1 ? html`<em>${MO[x.getMonth()].slice(0, 3)}</em>` : ''}<small>${WDs[x.getDay()]}</small><b>${x.getDate()}</b><i class=${cnt[d] ? 'dot' : ''}></i></button>`; }), [w0, T, UI.day, Object.keys(cnt).sort().join()]);
  return html`<div class="card week"><div class="strip hs" ref=${ref} onScroll=${mark}><div class="strip-in" style=${`width:${N * 100}%`}><i class="day-th" style=${`width:calc(100cqw / 7);transform:translateX(calc(${i} * 100cqw / 7))`}></i>
    ${btns}
  </div></div></div>`;
}
const dark = () => S.settings.mode === 'dark' || (S.settings.mode === 'auto' && (document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)));
function applyMode() { const m = S.settings.mode; if (m === 'auto') delete document.documentElement.dataset.mode; else document.documentElement.dataset.mode = m; }
function flipMode(e) { const b = e.currentTarget;  anim($('.ic', b), { transform: ['rotate(-90deg) scale(.4)', 'none'] }, { easing: BOUNCE, duration: BOUNCE_T * 1000 }); setMode(dark() ? 'light' : 'dark'); }
// toda la pantalla cambia de tono a la vez
function setMode(mode) { const R = document.documentElement, f = () => setPref({ mode }); if (!document.startViewTransition || RM.matches) return f(); R.classList.add('theming'); const v = document.startViewTransition(f), end = () => R.classList.remove('theming'); v.finished.then(end, end); }

function Hoy() {
  const T = today(), d = UI.day, list = Q.day(d), gh = Q.ghosts(d), dn = Q.doneOn(d).filter(t => !UI.linger.has(t.id)), loose = Q.loose(), x = D(d), isT = d === T;
  let body;
  if (!S.ready) body = html`<div class="skel">${[72, 54, 64, 46].map(w => html`<div><i></i><i style=${`width:${w}%`}></i></div>`)}</div>`;
  else if (UI.seg === 'todo') {
    const ctx = { where: true, day: true };
    const gs = S.settings.slots ? SLOTS.map(s => ({ s, L: list.filter(t => (t.slot || '') === s.id), G: gh.filter(t => (t.slot || '') === s.id) })).filter(g => g.L.length + g.G.length) : null;
    const gr = L => L.map(t => html`<${Row} key=${'g' + t.id} t=${t} ctx=${{ where: true, ghost: true }} />`);
    body = !list.length && !gh.length ? (d < T ? html`<${Empty} big="Este día ya pasó" small="Lo que quedó sin hacer te espera en Hoy." act="Volver a hoy" onAct=${() => setDay(T)} />` : isT && dn.length ? html`<${Empty} full big="Todo hecho" small=${`Has completado ${plural(dn.length, 'tarea', 'tareas')} hoy.`} />` : !all('tasks').length && !all('projects').length ? html`<${Empty} big="Empieza por una tarea" small="Pulsa + o arrástralo hasta aquí. Si prefieres, la guía te enseña los gestos en dos minutos." act="Añadir la guía" onAct=${seedGuide} />` : html`<${Empty} big=${isT ? 'Nada para hoy' : 'Día libre'} small="Arrastra el botón + hasta aquí para añadir algo." />`)
      : gs ? gs.map(g => html`<${Group} key=${g.s.id || 'day'} k=${'slot-' + g.s.id} title=${g.s.label} group=${g.s.id} rows=${[...Rows(g.L, ctx, g.s.id), ...gr(g.G)]} />`)
        : html`<${Group} key="flat" k="flat" rows=${[...Rows(list, ctx), ...gr(gh)]} />`;
  } else if (UI.seg === 'done') body = dn.length ? html`<${Group} key="dn" k="dn" rows=${Rows(dn, { where: true, done: true })} />` : html`<${Empty} big=${isT ? 'Aún nada tachado' : 'Sin tareas completadas'} small=${isT ? 'Lo que completes hoy aparecerá aquí.' : ''} />`;
  else {
    const inb = loose.filter(inInbox), rest = loose.filter(t => !inInbox(t)), q = d < T ? T : d, ctx = { quick: q };
    const by = [...openProjects().map(p => [p, rest.filter(t => t.project === p.id)]), ...areas().map(a => [a, rest.filter(t => !t.project && t.area === a.id)])].filter(x => x[1].length);
    body = loose.length ? html`${inb.length ? html`<${Group} key="inb" k="l-inb" title="Entrada" rows=${Rows(inb, ctx)} />` : ''}${by.map(([p, L]) => html`<${Group} key=${p.id} k=${'l-' + p.id} title=${p.title} rows=${Rows(L, ctx)} />`)}` : html`<${Empty} full big="Todo tiene su día" small="Aquí verás las tareas sin fecha, listas para pasar a un día con un toque." />`;
  }
  return html`<${Page} id="hoy" hidden=${UI.tab !== 'hoy'} pull>
    <header class="hi"><div><h1>${isT ? html`Hola${S.settings.name ? ', ' + S.settings.name : ''}` : `${cap(WD[x.getDay()])} ${x.getDate()}${x.getMonth() !== new Date().getMonth() ? ' ' + MO[x.getMonth()].slice(0, 3) : ''}`}</h1></div>
      ${isT ? html`<button class="sq" aria-label="Cambiar entre claro y oscuro" onClick=${flipMode}><${Ic} n=${dark() ? 'moon' : 'sun'} s=${17} w=${2.1} c="fillc" /></button>` : html`<button class="sq txt" onClick=${() => setDay(T)}>Hoy</button>`}</header>
    <${WeekStrip} />
    <div class="card main"><${Seg} label="Filtro" value=${UI.seg} onPick=${v => { if (v === UI.seg) return; if (UI.open) closeTask(false); const o = ['todo', 'done', 'loose']; go({ dir: o.indexOf(v) > o.indexOf(UI.seg) ? 1 : -1, seg: v }); }} items=${[{ id: 'todo', label: 'Por hacer', icon: 'loader' }, { id: 'done', label: 'Hechas', icon: 'check' }, { id: 'loose', label: 'Sin fecha', icon: 'clock' }]} />
      <div class=${'list' + (UI.open ? ' has-open' : '')} data-view=${d + UI.seg + S.ready} data-dir=${UI.dir} data-drop=${UI.seg === 'todo' && d >= T && S.ready ? 'day' : null}>${body}</div></div>
  <//>`;
}

/* ───────── Página ───────── */
function Page({ id, hidden, push, pull, title, right, left, children }) {
  const ref = useRef();
  useLayoutEffect(() => { if (push) pushIn(ref.current); if (pull) pullSearch($('.scroll', ref.current)); }, []);
  return html`<section class=${'page' + (push ? ' push' : '')} data-page=${id} hidden=${hidden} ref=${ref} tabindex="-1" aria-label=${title || (id === 'hoy' ? 'Hoy' : 'Proyectos')} inert=${push && ref.current && ref.current._out || (push ? (topOf() || {}).key !== id : !!topOf()) ? true : null}>
    ${pull ? html`<div class="pull" aria-hidden="true"><${Ic} n="search" s=${20} w=${2} /></div>` : ''}
    <div class="scroll" onScroll=${e => { const s = e.currentTarget; s.parentNode.classList.toggle('scrolled', s.scrollTop > 46); }} onClick=${e => { if (UI.open && !e.composedPath().some(n => n.classList && n.classList.contains('open'))) closeTask(); }}>
      ${title != null || push ? html`<div class="bar"><button class="rnd" aria-label="Volver" onClick=${left || back}><${Ic} n="arrow-left" s=${22} w=${1.9} /></button><span class="bar-t">${title}</span>${right || html`<span class="rnd ghosty"></span>`}</div>` : ''}
      <div class="wrap">${children}</div></div></section>`;
}
// una página que está saliendo ya no cuenta
const liveStack = () => UI.stack.filter(s => { const p = $(`[data-page="${s.key}"]`); return !p || !p._out; }), topOf = () => liveStack().pop();
function back() { const pg = $$('.page.push').filter(p => !p._out).pop(); if (UI.open) closeTask(); if (pg) popOut(pg); }
function push(type, id) { if (UI.open) closeTask(false); const top = topOf(); if (top && top.type === type && top.id === id) return; const s = { type, id, key: type + (id || '') + uid(), from: document.activeElement }; UI.stack.push(s); commit({ anim: false }); const pg = $(`[data-page="${s.key}"]`); pg && pg.focus({ preventScroll: true }); }

/* ───────── Proyectos ───────── */
function Ring({ n, done, size = 46, label }) {
  const N = clamp(n || 8, 1, 12), k = n > 12 ? Math.round(done / n * 12) : done, R0 = 19.5, gap = N === 1 ? 0 : 9, seg = 360 / N;
  const arc = i => { const a = (i * seg + gap / 2 - 90) * Math.PI / 180, b = ((i + 1) * seg - gap / 2 - 90 - (N === 1 ? .01 : 0)) * Math.PI / 180; return `M${23 + R0 * Math.cos(a)} ${23 + R0 * Math.sin(a)}A${R0} ${R0} 0 ${seg - gap > 180 ? 1 : 0} 1 ${23 + R0 * Math.cos(b)} ${23 + R0 * Math.sin(b)}`; };
  return html`<svg class="ring" width=${size} height=${size} viewBox="0 0 46 46" role="img" aria-label=${label}>${Array.from({ length: N }, (_, i) => html`<path key=${i} d=${arc(i)} class=${n && i < k ? (i === k - 1 ? 'last' : 'on') : ''} />`)}<text x="23" y="23.5" text-anchor="middle" dominant-baseline="central">${n ? n - done : ''}</text></svg>`;
}
function status(p) {
  const g = progress(p.id), T = today();
  if (p.done) return ['ok', 'Terminado']; if (p.due && p.due < T && g.left) return ['bad', 'Atrasado']; if (p.some) return ['', 'Algún día'];
  if (g.total && !g.left) return ['ok', 'Todo hecho']; return g.done ? ['go', 'En curso'] : ['', 'Sin empezar'];
}
const Pill = ({ p }) => { const [c, l] = status(p); return html`<span class=${'pill ' + c}>${c === 'ok' ? html`<${Ic} n="circle-check" s=${14} w=${2.2} />` : ''}${l}</span>`; };
function PCard({ p }) {
  const g = progress(p.id);
  return html`<article class="pc" key=${p.id}><div class="pc-in"><button class="pc-top" onClick=${() => push('project', p.id)}><${Ring} n=${g.total} done=${g.done} label=${`${g.left} pendientes de ${g.total}`} /><span class="pc-h"><b>${p.title || 'Sin título'}</b><span><${Pill} p=${p} />${p.due ? html`<small>${cap(para(p.due, false))}</small>` : ''}</span></span><span class="bub" style=${`background:${TINT[p.color] || TINT[0]}`}>${em1(icoOf(p))}</span></button></div>
    <button class="pc-ft" onClick=${() => push('project', p.id)}><span>${!g.total ? 'Sin tareas todavía' : !g.left ? 'Todo hecho' : `${g.done} de ${g.total} ${g.total === 1 ? 'hecha' : 'hechas'}`}</span><b>Abrir<${Ic} n="arrow-right" s=${17} w=${2} /></b></button></article>`;
}
const PRow = ({ p, sub }) => { const g = progress(p.id); return html`<button class=${'li' + (sub ? ' sub' : '')} key=${p.id} onClick=${() => push('project', p.id)}><${Ring} n=${g.total} done=${g.done} size=${28} label=${`${g.left} pendientes`} /><span class="grow"><span class="emo">${em1(icoOf(p))}</span>${p.title || 'Sin título'}</span>${p.due ? html`<small class=${p.due < today() ? 'late' : ''}>${relDay(p.due)}</small>` : ''}<${Ic} n="chevron-right" s=${18} /></button>`; };
const LISTS = [['inbox', 'Entrada', 'l-inbox'], ['upcoming', 'Programadas', 'l-plan'], ['anytime', 'Cualquier momento', 'l-any'], ['someday', 'Algún día', 'l-some'], ['log', 'Registro', 'l-log']];
const Projs = ({ L }) => S.settings.cards ? L.map(p => html`<${PCard} key=${p.id} p=${p} />`) : html`<div class="card lst">${L.map(p => html`<${PRow} key=${p.id} p=${p} />`)}</div>`;
const ACard = ({ a, n, t }) => html`<button class="card ac" key=${a.id} onClick=${() => push('area', a.id)}><span class="emo">${em1(icoOf(a, true))}</span><b>${a.title}</b><small>${n ? plural(n, 'proyecto', 'proyectos') : t ? plural(t, 'tarea', 'tareas') : 'Vacía'}</small></button>`;
function ARow({ a, L }) {
  const f = UI.folded['a-' + a.id], n = Q.area(a.id).length;
  return html`<div class="li ar"><button class="ar-n" onClick=${() => push('area', a.id)}><span class="emo">${em1(icoOf(a, true))}</span><span class="grow">${a.title}</span>${n ? html`<small>${n}</small>` : ''}${L.length ? '' : html`<${Ic} n="chevron-right" s=${18} />`}</button>${L.length ? html`<button class=${'ar-t' + (f ? '' : ' on')} aria-expanded=${!f} aria-label=${'Proyectos de ' + a.title} onClick=${() => fold('a-' + a.id)}><${Ic} n="chevron-right" s=${18} /></button>` : ''}</div>${L.length ? html`<div class=${'subs' + (f ? '' : ' on')} inert=${f ? true : null}><div>${L.map(p => html`<${PRow} key=${p.id} p=${p} sub />`)}</div></div>` : ''}`;
}
function Proyectos() {
  const ps = openProjects(), as = areas(), free = ps.filter(p => !p.area || !S.areas[p.area]), cards = S.settings.cards, of = a => ps.filter(p => p.area === a.id), q = findQ('proyectos');
  return html`<${Page} id="proyectos" hidden=${UI.tab !== 'proyectos'} pull>
    <header class="hi"><div><h1>Proyectos</h1></div><div class="hi-r"><button class="sq" aria-label=${cards ? 'Ver como lista' : 'Ver como tarjetas'} onClick=${() => { setPref({ cards: !cards }); $$('[data-page=proyectos] .wrap > :not(.hi, .fix)').forEach(n => anim(n, { opacity: [0, 1] }, { duration: 200, easing: 'ease-out' })); }}><${Ic} n=${cards ? 'list' : 'layout-grid'} s=${17} w=${2.1} /></button></div><${Find} tab="proyectos" s=${17} /></header>
    ${q ? html`<${Results} q=${q} go=${push} />` : html`<div class="card lst fix">${LISTS.map(([k, l, i]) => { const n = k === 'log' ? 0 : Q[k]().filter(t => !t.done).length; return html`<button class="li" key=${k} onClick=${() => push(k)}><${Ic} n=${i} s=${21} w=${1.8} c=${'c-' + k} /><span class="grow">${l}</span>${n ? html`<small>${n}</small>` : ''}<${Ic} n="chevron-right" s=${18} /></button>`; })}</div>
    ${free.length ? html`<${Projs} L=${free} />` : ''}
    ${!as.length ? '' : cards ? html`<div class="acs">${as.map(a => html`<${ACard} key=${a.id} a=${a} n=${of(a).length} t=${Q.area(a.id).length} />`)}</div>` : html`<div class="card lst">${as.map(a => html`<${ARow} key=${a.id} a=${a} L=${of(a)} />`)}</div>`}`}
  <//>`;
}

function Project({ id, k }) {
  const p = S.projects[id]; if (!p) return html`<${Page} id=${k} push title="" key=${k}><${Empty} big="Este proyecto ya no existe" /><//>`;
  const g = progress(id), ts = Q.project(id), op = ts.filter(t => p.done ? !t.done : isOpen(t)).sort(byOrd), dn = ts.filter(t => t.done && !UI.linger.has(t.id)).sort((a, b) => b.done - a.done), hs = p.headings || [], ok = new Set(hs.map(x => x.id)), top = op.filter(t => !ok.has(t.heading));
  const up = patch => { S.projects[id] = { ...S.projects[id], ...patch }; touch('projects/' + id); };
  const head = x => UI.edit === x.id ? html`<input class="g-in" id=${'h-' + x.id} aria-label="Nombre de la sección" placeholder="Nombre de la sección" ref=${once(x.title, el => el.focus({ preventScroll: true }))} onKeyDown=${e => { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur(); }} onBlur=${e => { const v = e.target.value.trim(); UI.edit = null; up({ headings: S.projects[id].headings.map(q => q.id === x.id ? { ...q, title: v } : q).filter(q => q.title) }); commit(); }} />` : x.title;
  const ctx = { date: true };
  return html`<${Page} id=${k} push title=${p.title} right=${html`<button class="rnd" aria-label="Opciones del proyecto" onClick=${e => projectMenu(p, e.currentTarget)}><${Ic} n="ellipsis" s=${22} w=${2} /></button>`}>
    <header class="ph"><${Ring} n=${g.total} done=${g.done} size=${46} label=${`${g.left} pendientes de ${g.total}`} /><div><textarea class="ph-t" rows="1" id=${'pt-' + id} aria-label="Nombre del proyecto" ref=${once(p.title)} onInput=${e => { fit(e.target); up({ title: e.target.value.replace(/\n/g, ' ') }); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }} onBlur=${() => commit({ anim: false })}></textarea><div class="ph-m"><${Pill} p=${p} />${p.due ? html`<button onClick=${() => pickDue(p.due, d => { up({ due: d }); commit(); })}>${cap(para(p.due, false))}</button>` : ''}${S.areas[p.area] ? html`<button onClick=${() => push('area', p.area)}>${S.areas[p.area].title}</button>` : ''}</div></div><button class="bub lg" aria-label="Cambiar icono" style=${`background:${TINT[p.color] || TINT[0]}`} onClick=${() => editProject(p)}>${em1(icoOf(p))}</button></header>
    <textarea class="ph-n" rows="1" id=${'pn-' + id} aria-label="Notas del proyecto" placeholder="Notas" ref=${once(p.notes)} onInput=${e => { fit(e.target); up({ notes: e.target.value }); }}></textarea>
    <div class="card main np"><div class=${'list' + (UI.open ? ' has-open' : '')} data-view=${id} data-drop="project">
      ${top.length || !hs.length && !op.length ? html`<div class="grp" data-k="g" key="top">${top.length ? Rows(top, ctx, '') : html`<${Empty} full=${g.total > 0} big=${g.total ? 'Todo hecho' : 'Un proyecto por empezar'} small=${g.total ? '' : 'Pulsa + para añadir la primera tarea.'} act=${g.total && !p.done ? 'Completar proyecto' : ''} onAct=${() => { tx('Proyecto terminado', put => put('projects', p.id, { done: Date.now() })); back(); }} />`}</div>` : ''}
      ${hs.map(x => html`<${Group} key=${x.id} k=${'h-' + x.id} title=${head(x)} group=${x.id} rows=${Rows(op.filter(t => t.heading === x.id), ctx, x.id)} extra=${html`<button class="g-m" aria-label=${'Opciones de ' + x.title} onClick=${e => headingMenu(p, x, e.currentTarget)}><${Ic} n="ellipsis" s=${18} w=${2} /></button>`} />`)}
    </div></div>
    ${dn.length ? html`<div class=${'main np dn' + (!hs.length ? ' fl' : '')}><div class="list" data-view=${id + 'dn'}><${Group} k=${'dn-' + id} title=${plural(dn.length, 'completada', 'completadas')} rows=${Rows(dn, {})} /></div></div>` : ''}
  <//>`;
}
function addHeading(id) { const n = { id: uid(), title: '' }; S.projects[id] = { ...S.projects[id], headings: [...(S.projects[id].headings || []), n] }; UI.edit = n.id; commit(); const i = $('#h-' + n.id), sc = i && i.closest('.scroll'); if (sc) { const y = i.getBoundingClientRect().top - sc.getBoundingClientRect().top; if (y > sc.clientHeight * .4) glide(sc, y - sc.clientHeight * .3); } }

function Area({ id, k }) {
  const a = S.areas[id]; if (!a) return html`<${Page} id=${k} push title=""><${Empty} big="Esta área ya no existe" /><//>`;
  const L = Q.area(id), ps = openProjects().filter(p => p.area === id);
  return html`<${Page} id=${k} push title=${a.title} right=${html`<button class="rnd" aria-label="Opciones del área" onClick=${e => areaMenu(a, e.currentTarget)}><${Ic} n="ellipsis" s=${22} w=${2} /></button>`}>
    <header class="lh"><h1><span class="emo">${em1(icoOf(a, true))}</span>${a.title}</h1></header>
    ${L.length ? html`<div class="card main np" key="l"><div class=${'list' + (UI.open ? ' has-open' : '')} data-view=${id} data-drop="area"><div class="grp" data-k="g">${Rows(L, { date: true })}</div></div></div>` : ps.length ? '' : html`<${Empty} big="Área vacía" small="Pulsa + para añadir una tarea o un proyecto." />`}
    ${ps.length ? html`<${Projs} L=${ps} />` : ''}
  <//>`;
}

const EMPTY = { inbox: ['Entrada vacía', 'Lo que apuntes sin fecha ni proyecto cae aquí.'], upcoming: ['Nada a la vista', 'Las tareas con fecha futura aparecerán por días.'], anytime: ['Nada pendiente', 'Aquí se juntan las tareas que puedes hacer ya.'], someday: ['Sin ideas aparcadas', 'Guarda aquí lo que quizá hagas más adelante.'], log: ['Aún nada en el registro', 'Todo lo que completes queda guardado aquí.'], trash: ['Papelera vacía', ''] };
function ListPage({ type, k }) {
  const L = Q[type](), name = type === 'trash' ? 'Papelera' : LISTS.find(x => x[0] === type)[1]; let body, drop = null;
  const has = UI.open ? ' has-open' : '';
  const wrap = (kids, v = type, dr) => html`<div class=${'list' + has} data-view=${v} data-drop=${dr}>${kids}</div>`;
  const some = type === 'someday' ? openProjects().filter(p => p.some) : [];
  const ghosts = []; if (type === 'upcoming') for (let i = 1; i <= 14; i++) { const d = addDays(today(), i); Q.ghosts(d).forEach(t => (t.repeat.unit !== 'day' || t.repeat.every > 2) && ghosts.push([d, t])); }
  if (!L.length && !some.length && !ghosts.length) body = html`<div class="card main np">${wrap(html`<${Empty} full=${type === 'inbox'} big=${EMPTY[type][0]} small=${EMPTY[type][1]} />`)}</div>`;
  else if (type === 'upcoming') {
    const by = {}; L.forEach(t => (by[t.when || t.due] = by[t.when || t.due] || [[], []])[0].push(t)); ghosts.forEach(([d, t]) => (by[d] = by[d] || [[], []])[1].push(t));
    body = html`<div class="card main np">${wrap(Object.keys(by).sort().map(d => { const x = D(d), n = diffDays(d, today()); return html`<div class="grp dg" data-k="g" key=${d}><button class="d-head" data-group=${d} onClick=${() => { UI.stack = []; UI.tab = 'hoy'; setDay(d); commit({ anim: false }); }}><b>${x.getDate()}</b><span>${n === 1 ? 'Mañana' : cap(WD[x.getDay()])}</span><small>${n > 6 || x.getMonth() !== new Date().getMonth() ? cap(MO[x.getMonth()]) : ''}</small></button>${Rows(by[d][0], { where: true, on: d })}${by[d][1].map(t => html`<${Row} key=${'g' + t.id} t=${t} ctx=${{ where: true, ghost: true }} />`)}</div>`; }), type, 'plan')}</div>`;
  } else if (type === 'log' || type === 'trash') {
    const f = type === 'log' ? 'done' : 'trash', by = {}; L.slice(0, 250).forEach(t => { const d = iso(new Date(t[f])); (by[d] = by[d] || []).push(t); });
    const item = t => t.isProject ? html`<button class="li in" key=${t.id} onClick=${() => type === 'trash' ? trashMenu(t, 'projects') : push('project', t.id)}><span class="bub sm" style=${`background:${TINT[t.color]}`}>${em1(icoOf(t))}</span><span class="grow">${t.title}</span><small>Proyecto</small></button>` : html`<${Row} key=${t.id} t=${t} ctx=${type === 'trash' ? { trash: true, where: true } : { where: true, done: true }} />`;
    body = html`<div class="card main np">${wrap(Object.entries(by).map(([d, T]) => html`<${Group} key=${d} k=${type + d} title=${relDay(d, true)} rows=${T.map(item)} />`))}</div>`;
  } else if (type === 'inbox') body = html`<div class="card main np">${wrap(html`<div class="grp" data-k="g">${Rows(L, { quick: today() })}</div>`, type, 'inbox')}</div>`;
  else {
    const free = L.filter(t => !t.project && !t.area), by = [...openProjects().map(p => [p, L.filter(t => t.project === p.id)]), ...areas().map(a => [a, L.filter(t => !t.project && t.area === a.id)])].filter(x => x[1].length), ctx = { date: true };
    body = html`${some.length ? html`<${Projs} L=${some} />` : ''}${L.length ? html`<div class="card main np">${wrap(html`${free.length ? by.length ? html`<${Group} key="free" k=${type + '-free'} title="Sin proyecto" rows=${Rows(free, ctx)} />` : html`<div class="grp" data-k="g" key="free">${Rows(free, ctx)}</div>` : ''}${by.map(([p, X]) => html`<${Group} key=${p.id} k=${type + p.id} title=${p.title} rows=${Rows(X, ctx)} />`)}`)}</div>` : ''}`;
  }
  const n = L.filter(t => !t.done).length;
  return html`<${Page} id=${k} push title=${name} right=${type === 'trash' && L.length ? html`<button class="rnd" aria-label="Vaciar papelera" onClick=${emptyTrash}><${Ic} n="trash-2" s=${20} /></button>` : type !== 'trash' && type !== 'log' && L.length ? html`<button class="rnd" aria-label="Seleccionar varias" onClick=${() => startSel()}><${Ic} n="square-check-big" s=${20} /></button>` : null}>
    <header class="lh"><h1>${name}</h1></header>${body}<//>`;
}

/* ───────── Buscar ───────── */
// En Proyectos y Ajustes el botón se abre en su sitio y lo de debajo se filtra al escribir; desde Hoy se abre como página
const findQ = tab => UI.find && UI.find.tab === tab ? UI.find.q.trim() : '';
function openFind(tab) { if (UI.open) closeTask(false); if (!UI.find || UI.find.tab !== tab) { UI.find = { tab, q: '' }; const i = $('#f-' + tab); if (i) i.value = ''; } commit({ anim: false }); const i = $('#f-' + tab); i && i.focus({ preventScroll: true }); }
function closeFind() { const f = UI.find; if (!f) return; UI.find = null; const i = $('#f-' + f.tab); if (i) { i.value = ''; i.blur(); } commit({ anim: false }); }
function Find({ tab, s }) {
  const on = !!UI.find && UI.find.tab === tab, k = on ? null : -1;
  return html`<div class=${'xf' + (on ? ' on' : '')} role="search"><button class="xf-b" aria-label="Buscar" aria-expanded=${on} onClick=${() => openFind(tab)}><${Ic} n="search" s=${s} w=${s > 20 ? 1.9 : 2.2} /></button><input id=${'f-' + tab} type="search" placeholder="Tareas, proyectos, notas…" aria-label="Buscar" autocomplete="off" enterkeyhint="search" tabindex=${k} onInput=${e => { if (UI.find) { UI.find.q = e.target.value; commit({ anim: false }); } }} onKeyDown=${e => e.key === 'Enter' && e.target.blur()} onBlur=${() => setTimeout(() => { const i = $('#f-' + tab); if (UI.find && UI.find.tab === tab && !UI.find.q && document.activeElement !== i) closeFind(); }, 150)} /><button class="xf-x" aria-label="Cerrar la búsqueda" tabindex=${k} onClick=${closeFind}><${Ic} n="x" s=${18} w=${2.1} /></button></div>`;
}
function Results({ q, tag, go }) {
  const n = plain(q.trim()), hit = s => plain(s || '').includes(n), on = n || tag; if (!on) return '';
  const ps = n && !tag ? all('projects').filter(p => !p.trash && (hit(p.title) || hit(p.notes))).slice(0, 8) : [], as = n && !tag ? areas().filter(a => hit(a.title)) : [], ls = n && !tag ? LISTS.filter(l => hit(l[1])) : [];
  const ts = all('tasks').filter(t => alive(t) && (!tag || (t.tags || []).includes(tag)) && (!n || hit(t.title) || hit(t.notes) || (t.tags || []).some(hit) || (t.check || []).some(c => hit(c.t)))).sort((a, b) => !!a.done - !!b.done || b.created - a.created).slice(0, 60);
  return html`${ls.length + ps.length + as.length ? html`<div class="card lst">${ls.map(([ty, l, i]) => html`<button class="li" key=${ty} onClick=${() => go(ty)}><${Ic} n=${i} s=${21} w=${1.8} c=${'c-' + ty} /><span class="grow">${l}</span><${Ic} n="chevron-right" s=${18} /></button>`)}${as.map(a => html`<button class="li" key=${a.id} onClick=${() => go('area', a.id)}><span class="emo">${em1(icoOf(a, true))}</span><span class="grow">${a.title}</span><small>Área</small></button>`)}${ps.map(p => html`<${PRow} key=${p.id} p=${p} />`)}</div>` : ''}
    ${ts.length ? html`<div class="card main np"><div class=${'list' + (UI.open ? ' has-open' : '')} data-view=${'s' + n + tag}><div class="grp" data-k="g">${Rows(ts, { where: true, date: true })}</div></div></div>` : ls.length + ps.length + as.length ? '' : html`<${Empty} big="Sin resultados" small=${n ? `No hay nada con «${q}».` : ''} />`}`;
}
function openSearch() { if (UI.tab !== 'hoy' && !UI.stack.length) return openFind(UI.tab); push('search'); const i = $('#q-search'); i && i.focus({ preventScroll: true }); }
function Search({ k, id }) {
  const [q, setQ] = useState(''), [tag, setTag] = useState(id || null), tags = Q.tags();
  
  return html`<${Page} id=${k} push title="Buscar">
    <label class="find"><${Ic} n="search" s=${19} w=${2} /><input id="q-search" aria-label="Buscar" type="search" placeholder="Tareas, proyectos, notas…" autocomplete="off" enterkeyhint="search" onInput=${e => setQ(e.target.value)} onKeyDown=${e => e.key === 'Enter' && e.target.blur()} /></label>
    ${tags.length ? html`<div class="chips hs row1">${tags.map(([t, c]) => html`<button key=${t} class=${'chip' + (tag === t ? ' on' : '')} onClick=${() => setTag(tag === t ? null : t)}><${Ic} n="tag" s=${13} w=${2} />${t}${c ? html`<em>${c}</em>` : ''}</button>`)}</div>` : ''}
    ${q.trim() || tag ? html`<${Results} q=${q} tag=${tag} go=${push} />` : html`<${Empty} big="¿Qué buscas?" small="También puedes tirar hacia abajo en Hoy para llegar aquí." />`}<//>`;
}

/* ───────── Ajustes ───────── */
const AVISOS = typeof AV !== 'undefined'; // sólo en la web: las notificaciones necesitan la app en la pantalla de inicio
const Li = ({ icon, label, val, onTap, right, danger }) => html`<${right ? 'div' : 'button'} class=${'li' + (danger ? ' danger' : '')} onClick=${onTap}><${Ic} n=${icon} s=${23} w=${1.5} /><span class="grow">${label}</span>${val != null ? html`<small>${val}</small>` : ''}${right || html`<${Ic} n="chevron-right" s=${20} w=${1.7} />`}<//>`;
function weekStats(off = 0) { const w = addDays(weekStart(today()), off * 7); return Array.from({ length: 7 }, (_, i) => { const d = addDays(w, i); return { d, n: Q.doneOn(d).length }; }); }
const Avatar = ({ s = 57 }) => html`<span class="ava" style=${`width:${s}px;height:${s}px;font-size:${s * .56}px;background:${S.settings.avatarBg}`}>${S.settings.avatar}</span>`;
function Ajustes() {
  const s = S.settings, n = weekStats().reduce((a, b) => a + b.n, 0), T = today(), k = diffDays(T, weekStart(T)) + 1, m = weekStats(-1).slice(0, k).reduce((a, b) => a + b.n, 0), pick = (t, opts, key) => actions(t, opts.map(([v, l, i]) => ({ label: l, icon: i, on: s[key] === v, fn: () => key === 'mode' ? setTimeout(() => setMode(v), 240) : setPref({ [key]: v }) })));
  const mode = { auto: 'Automática', light: 'Clara', dark: 'Oscura' }, tr = Q.trash().length;
  return html`<${Page} id="ajustes" hidden=${UI.tab !== 'ajustes'} title="Ajustes" left=${() => go({ tab: 'hoy' })} right=${html`<span class="rnd ghosty"></span><${Find} tab="ajustes" s=${23} />`}>
    ${findQ('ajustes') ? html`<${Results} q=${findQ('ajustes')} go=${push} />` : html`<div class="set"><button class="card me-c" onClick=${editProfile}><${Avatar} /><span class="grow"><b>${s.name || 'Tu nombre'}</b><small>${s.name ? 'Nombre y avatar' : 'Toca para presentarte'}</small></span><${Ic} n="chevron-right" s=${20} w=${1.7} /></button>
    <div class="blk"><svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true"><path d="M26 5c1.6 11 5 14.600 16 17-11 2.200-14.400 5.600-16 17-1.600-11.400-5-14.800-16-17 11-2.400 14.400-6 16-17z"/><path d="M8.500 1.500c.6 4.200 1.900 5.500 6 6.300-4.100.8-5.400 2.100-6 6.300-.6-4.200-1.900-5.500-6-6.300 4.100-.8 5.400-2.100 6-6.300z"/></svg><span class="grow"><b>Tu semana</b><small>${n ? `Has completado ${plural(n, 'tarea', 'tareas')}${m && n !== m ? `, ${Math.abs(n - m)} ${n > m ? 'más' : 'menos'} que la semana pasada a estas alturas` : ''}.` : 'Completa tu primera tarea de la semana y aquí verás tu ritmo.'}</small></span><button onClick=${() => push('progress')}>Ver<${Ic} n="chevron-right" s=${15} w=${2.2} /></button></div>
    <div class="card lst big"><${Li} icon="palette" label="Apariencia" val=${mode[s.mode]} onTap=${() => pick('Apariencia', [['auto', 'Automática', 'sun-moon'], ['light', 'Clara', 'sun'], ['dark', 'Oscura', 'moon']], 'mode')} />
      <${Li} icon="calendar" label="La semana empieza en" val=${cap(WD[s.weekStart])} onTap=${() => pick('La semana empieza en', [[1, 'Lunes'], [0, 'Domingo'], [6, 'Sábado']], 'weekStart')} />
      <${Li} icon="tag" label="Etiquetas" val=${Q.tags().length || ''} onTap=${() => push('tags')} />
      <${Li} icon="sunrise" label="Agrupar por momento del día" right=${html`<${Switch} on=${s.slots} label="Agrupar por momento del día" onFlip=${v => setPref({ slots: v })} />`} />
      <${Li} icon="smile" label="Iconos automáticos" right=${html`<${Switch} on=${s.autoEmoji} label="Iconos automáticos" onFlip=${v => setPref({ autoEmoji: v })} />`} /></div>
    <div class="card lst big">${AVISOS ? html`<${Li} icon="bell" label="Avisos" val=${AV.label()} onTap=${() => AV.menu()} />` : ''}${SY.st.in ? html`<${Li} icon="layout-grid" label="Widget" onTap=${() => VIN.menu()} />` : ''}<${Li} icon="hand" label="Gestos" onTap=${() => push('gestures')} /><${Li} icon="shield-check" label="Copia de seguridad" onTap=${() => push('backup')} /><${Li} icon="trash-2" label="Papelera" val=${tr || ''} onTap=${() => push('trash')} /></div>
    <div class="card lst big"><${Li} icon="circle-question-mark" label="Añadir la guía de inicio" onTap=${() => { seedGuide(); }} /><${Li} icon="cloud" label="Sincronización" val=${syncLabel()} onTap=${syncMenu} /></div></div>`}<//>`;
}
function Progress({ k }) {
  const W = weekStats(), n = W.reduce((a, b) => a + b.n, 0), P0 = weekStats(-1).reduce((a, b) => a + b.n, 0), mx = Math.max(4, ...W.map(x => x.n)), T = today();
  let st = 0, d = Q.doneOn(T).length ? T : addDays(T, -1); while (Q.doneOn(d).length && st < 999) { st++; d = addDays(d, -1); }
  const by = {}; W.forEach(x => Q.doneOn(x.d).forEach(t => { const p = S.projects[t.project] || S.areas[t.area]; const key = p ? p.id : ''; by[key] = by[key] || { t: p ? p.title : 'Sin proyecto', e: p ? icoOf(p) : ':tray', n: 0 }; by[key].n++; })); const B = Object.values(by).sort((a, b) => b.n - a.n).slice(0, 6);
  return html`<${Page} id=${k} push title="Tu semana"><header class="lh"><h1>${plural(n, 'tarea hecha', 'tareas hechas')}</h1></header>
    <div class="card bars" role="img" aria-label=${W.map(x => `${WD[D(x.d).getDay()]}: ${x.n}`).join(', ')}>${W.map(x => html`<div class=${(x.d === T ? 'now' : '') + (x.d > T ? ' fut' : '')}><em>${x.n || ''}</em><i style=${`height:${Math.max(3, x.n / mx * 100)}%`}></i><small>${WDs[D(x.d).getDay()]}</small></div>`)}</div>
    <div class="two st"><div class="card"><b>${st}</b><small>${st === 1 ? 'día seguido' : 'días seguidos'}</small></div><div class="card"><b>${all('tasks').filter(t => t.done && alive(t)).length}</b><small>completadas en total</small></div></div>
    ${B.length ? html`<div class="card main np hb"><h2>Dónde se fue la semana</h2>${B.map(b => html`<div><span class="emo">${em1(b.e)}</span><span class="grow">${b.t}<i style=${`width:${b.n / B[0].n * 100}%`}></i></span><b>${b.n}</b></div>`)}</div>` : ''}
    <div class="card lst"><${Li} icon="book-check" label="Registro completo" onTap=${() => push('log')} /></div><//>`;
}
const GEST = [['swipe-right', 'Desliza a la derecha', 'Completa la tarea.'], ['swipe-left', 'Desliza a la izquierda', 'Abre el calendario para programarla.'], ['swipe-end', 'Sigue hasta el final', 'Hacia la izquierda, la manda a la papelera. Siempre puedes deshacer.'], ['grip-vertical', 'Mantén pulsada y arrastra', 'Cámbiala de orden o de grupo, o suéltala sobre un día de la semana.'], ['ellipsis', 'Mantén pulsada y suelta', 'Abre el menú: mover, duplicar, seleccionar varias.'], ['circle-plus', 'Arrastra el botón +', 'Suéltalo en la lista y la tarea nace en ese punto. Sobre un día, nace con esa fecha.'], ['swipe-down', 'Tira hacia abajo', 'Desde arriba de Hoy o Proyectos, abre la búsqueda.'], ['swipe-edge', 'Desliza desde el borde izquierdo', 'Vuelve a la página anterior.']];
const Gestures = ({ k }) => html`<${Page} id=${k} push title="Gestos"><header class="lh"><h1>Gestos</h1></header><div class="card lst gst">${GEST.map(([i, a, b]) => html`<div class="li"><${Ic} n=${i} s=${24} w=${1.6} /><span class="grow">${a}<small>${b}</small></span></div>`)}</div>
  <header class="lh sm"><h2>Escribe como hablas</h2></header><div class="card lst gst">${[['mañana a las 10', 'Fecha y hora'], ['cada lunes por la tarde', 'Repetición y momento del día'], ['antes del 24 dic', 'Fecha límite'], ['#casa', 'Etiqueta'], ['@nombre', 'Proyecto o área']].map(([a, b]) => html`<div class="li"><span class="grow">«${a}»</span><small>${b}</small></div>`)}</div><//>`;
function Tags({ k }) {
  const L = Q.tags(), ren = (a, b) => tx(b ? 'Etiqueta renombrada' : 'Etiqueta eliminada', put => { all('tasks').filter(t => (t.tags || []).includes(a)).forEach(t => put('tasks', t.id, { tags: [...new Set(t.tags.map(x => x === a ? b : x).filter(Boolean))] })); S.settings.tags = [...new Set((S.settings.tags || []).map(x => x === a ? b : x).filter(Boolean))]; touch('meta/settings'); });
  return html`<${Page} id=${k} push title="Etiquetas"><header class="lh"><h1>Etiquetas</h1></header>${L.length ? html`<div class="card lst">${L.map(([t, n]) => html`<button class="li" key=${t} onClick=${e => menu(e.currentTarget, [{ icon: 'list', label: 'Ver tareas', fn: () => push('search', t) }, { icon: 'pencil', label: 'Renombrar', fn: () => ask('Renombrar etiqueta', t, v => ren(t, v.replace(/^#/, '').replace(/\s+/g, '-'))) }, { icon: 'trash-2', label: 'Eliminar', danger: 1, fn: () => ren(t, '') }])}><${Ic} n="tag" s=${20} w=${1.6} /><span class="grow">${t}</span><small>${n || ''}</small><${Ic} n="ellipsis" s=${18} /></button>`)}</div>` : ''}<button class="dash" onClick=${() => ask('Nueva etiqueta', '', v => setPref({ tags: [...new Set([...(S.settings.tags || []), v.replace(/^#/, '').replace(/\s+/g, '-')])] }))}><${Ic} n="plus" s=${17} w=${2} />Nueva etiqueta</button><//>`;
}
function Backup({ k }) {
  const f = useRef(), data = () => JSON.stringify({ app: 'trazo', v: 1, at: new Date().toISOString(), tasks: S.tasks, projects: S.projects, areas: S.areas, settings: S.settings }, null, 1);
  const save = async () => {
    const name = `trazo-${today()}.json`, file = new File([data()], name, { type: 'application/json' });
    if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Copia guardada');
  };
  const load = async e => { const file = e.target.files[0]; e.target.value = ''; if (!file) return; try { const j = JSON.parse(await file.text()); if (j.app !== 'trazo') throw 0; if (j.settings && !S.settings.name) setPref({ ...j.settings }); tx('Copia recuperada', put => KINDS.forEach(k => Object.values(j[k] || {}).forEach(o => o && o.id && /^[\w-]+$/.test(o.id) && put(k, o.id, k === 'tasks' ? { ...newTask(), ...o } : k === 'projects' ? { ...newProject(), ...o } : o)))); } catch (_) { toast('Ese archivo no es una copia de Trazo'); } };
  return html`<${Page} id=${k} push title="Copia de seguridad"><header class="lh"><h1>Copia de seguridad</h1></header><div class="card lst big"><${Li} icon="download" label="Guardar en un archivo" onTap=${save} /><${Li} icon="copy" label="Copiar al portapapeles" onTap=${() => navigator.clipboard.writeText(data()).then(() => toast('Copiado'), () => toast('No se ha podido copiar'))} /><${Li} icon="upload" label="Recuperar de un archivo" onTap=${() => f.current.click()} /></div><input type="file" id="imp" accept=".json,application/json" hidden ref=${f} onChange=${load} /><p class="note">Al recuperar una copia, sus tareas se suman a las que ya tienes; si alguna coincide, gana la de la copia.</p><//>`;
}
