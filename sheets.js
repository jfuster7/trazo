// Trazo · hojas, menús, captura rápida y arranque
'use strict';

/* ───────── Aviso con deshacer ───────── */
let tToast = 0;
// lo que se va deja una copia que se funde: el estado cambia al momento y nada desaparece de golpe
function ghostOut(el, to = 'scale(.94)', ms = 150) {
  if (!el || !el.offsetWidth) return; const cs = getComputedStyle(el), now = cs.transform, o = +cs.opacity, home = el.classList.contains('menu') ? '' : 'translateX(-50%) ', c = el.cloneNode(true);
  Object.assign(c.style, { position: 'fixed', left: el.offsetLeft + 'px', top: el.offsetTop + 'px', right: 'auto', bottom: 'auto', width: el.offsetWidth + 'px', maxWidth: 'none', margin: 0, animation: 'none', transition: 'none', pointerEvents: 'none', zIndex: 79 });
  el.style.visibility = 'hidden'; c.removeAttribute('role'); c.setAttribute('aria-hidden', 'true'); c.inert = true; c.dataset.ghost = ''; document.body.append(c);
  c.animate(RM.matches ? { opacity: [o, 0] } : { opacity: [o, 0], transform: [now, home + to] }, { duration: ms, easing: 'ease-in', fill: 'forwards' }).onfinish = () => c.remove();
}
const toastOff = () => { clearTimeout(tToast); if (!UI.toast) return; ghostOut($('.toast:not([data-ghost])'), 'translateY(12px)', 180); UI.toast = null; };
// un aviso que sustituye a otro cambia el texto en su sitio; los del mismo tipo se suman y se deshacen juntos
function setToast(text, undo, { merge, many, add = 1 } = {}) {
  UI.toastN = (UI.toastN || 0) + 1; const o = UI.toast, same = merge && o && o.merge === merge; clearTimeout(tToast);
  UI.toast = { text: same ? many(o.n + add) : text, undo: same ? () => { undo(); o.undo(); } : undo, id: o ? o.id : uid(), merge, n: same ? o.n + add : add };
  const end = () => { if ($('.toast:not([data-ghost])') && $('.toast:not([data-ghost])').contains(document.activeElement)) return tToast = setTimeout(end, 2000); toastOff(); whenIdle(() => commit({ anim: false })); }; // no se va mientras se está en él
  tToast = setTimeout(end, merge === 'done' ? 4000 : undo ? 6000 : 3200);
}
function toast(...a) { setToast(...a); whenIdle(() => commit({ anim: false })); }
const Toast = () => UI.toast ? html`<div class=${'toast' + (UI.sel ? ' hi' : UI.open ? ' lo' : '')} role="status" key=${UI.toast.id}><span>${UI.toast.text}</span>${UI.toast.undo ? html`<button onClick=${() => { const u = UI.toast.undo; toastOff(); tick(); u(); }}>Deshacer</button>` : ''}</div>` : null;

/* ───────── Hoja ───────── */
// el foco entra en lo que se abre y vuelve a su origen al cerrar; a un campo de texto no, para no levantar el teclado solo
const focusIn = (box, from) => { const n = box && $('h2, .toast, [data-f]', box); if (n && !box.contains(document.activeElement)) { n.tabIndex = -1; n.focus({ preventScroll: true }); } return from; };
const focusBack = n => { if (n && n.isConnected && !n.closest('[inert], [hidden]') && !/INPUT|TEXTAREA|BODY/.test(n.tagName) && (document.activeElement === document.body || !document.activeElement)) n.focus({ preventScroll: true }); };
function openSheet(s) { const a = s.from = document.activeElement; a && a !== document.body && a.blur(); toastOff(); s.id = uid(); UI.sheets.push(s); commit({ anim: false }); focusIn(s.el); return s; }
function closeSheet(s, v = 0) { if (s.out) return; s.out = 1; (s.pop ? popOutCard : sheetOut)(s.el, v, () => { UI.sheets = UI.sheets.filter(x => x !== s); commit({ anim: false }); focusBack(s.from); }); s.onClose && s.onClose(); }
function Sheet({ s }) {
  const el = useRef(), sc = useRef();
  useLayoutEffect(() => { s.el = el.current; s.pop ? popInCard(el.current, sc.current) : sheetIn(el.current, sc.current, v => closeSheet(s, v)); }, []);
  const under = UI.sheets[UI.sheets.length - 1] !== s && !s.out ? true : null;
  if (s.pop) return html`<div class="layer" inert=${under}><div class="scrim" ref=${sc} onClick=${() => closeSheet(s)}></div><div class="pop" role="dialog" aria-modal="true" aria-label=${s.title} ref=${el}><${s.body} s=${s} close=${() => closeSheet(s)} /></div></div>`;
  return html`<div class="layer" inert=${under}><div class="scrim" ref=${sc} onClick=${() => closeSheet(s)}></div><div class=${'sheet' + (s.tall ? ' tall' : '')} role="dialog" aria-modal="true" aria-label=${s.title} ref=${el}><div class="sheet-head"><i class="grab"></i><div>${s.left ? html`<button class="tb" onClick=${() => s.left[1](() => closeSheet(s))}>${s.left[0]}</button>` : html`<s></s>`}<h2>${s.title}</h2><button class="tb b" onClick=${() => closeSheet(s)}>Listo</button></div></div><div class="sheet-body"><${s.body} s=${s} close=${() => closeSheet(s)} /></div></div></div>`;
}
const actions = (title, items, text) => openSheet({ title, body: ({ close }) => html`${text ? html`<p class="note">${text}</p>` : ''}<div class="opts">${items.map(i => html`<button class=${'li' + (i.danger ? ' danger' : '')} onClick=${() => { close(); i.fn(); }}>${i.emo ? html`<span class="emo">${em1(i.emo)}</span>` : i.icon ? html`<${Ic} n=${i.icon} s=${21} w=${1.6} />` : ''}<span class="grow">${i.label}</span>${i.on ? html`<${Ic} n="check" s=${20} w=${2.2} />` : ''}</button>`)}</div>` });

/* ───────── Calendario por semanas: empieza en la de hoy ───────── */
function Cal({ value, onPick }) {
  const T = today(), s0 = weekStart(T), W = 35, N = 24, ref = useRef(), at = value && value >= s0 ? clamp(Math.floor(diffDays(value, s0) / W), 0, N - 1) : 0, [i, setI] = useState(at);
  const cnt = useMemo(() => { const c = {}; openTasks().forEach(t => { const d = t.when || t.due; if (d) c[d] = 1; }); return c; }, []);
  const to = (n, b = 'smooth') => { const e = ref.current; e.scrollTo({ left: n * e.offsetWidth, behavior: RM.matches ? 'instant' : b }); };
  useLayoutEffect(() => to(at, 'instant'), []); const seen = useRef(value);
  useEffect(() => { if (value !== seen.current) { seen.current = value; if (at !== i) to(at); } }, [value]);
  const a = i ? addDays(s0, i * W) : T, b = addDays(s0, i * W + W - 1), mo = d => MO[+d.slice(5, 7) - 1];
  return html`<div class="cal"><div class="cal-h"><b>${a.slice(0, 7) === b.slice(0, 7) ? cap(mo(a)) : cap(mo(a)) + ' – ' + mo(b)} ${b.slice(0, 4) !== T.slice(0, 4) || a.slice(0, 7) === b.slice(0, 7) ? html`<span>${b.slice(0, 4)}</span>` : ''}</b><button aria-label="Semanas anteriores" disabled=${!i} onClick=${() => to(i - 1)}><${Ic} n="chevron-left" /></button><button aria-label="Semanas siguientes" disabled=${i === N - 1} onClick=${() => to(i + 1)}><${Ic} n="chevron-right" /></button></div>
    <div class="cal-w">${weekdayOrder().map(d => html`<span>${WDs[d]}</span>`)}</div>
    <div class="cal-s hs" ref=${ref} onScroll=${e => { const n = Math.round(e.target.scrollLeft / e.target.offsetWidth); if (n !== i) setI(n); }}>${Array.from({ length: N }, (_, k) => html`<div class="cal-m" key=${k} inert=${k !== i ? true : null}>${Math.abs(k - i) < 2 || k === at ? Array.from({ length: W }, (_, x) => { const d = addDays(s0, k * W + x), n = +d.slice(8); if (d < T) return html`<span key=${d}></span>`; const m1 = n === 1; return html`<button key=${d} class=${(d === value ? 'on' : '') + (d === T ? ' t' : '') + (m1 ? ' mo' : '')} aria-label=${relDay(d, true)} aria-pressed=${d === value} onClick=${() => { tick(); onPick(d); }}>${m1 ? html`<em>${mo(d).slice(0, 3)}</em>` : ''}${n}<i class=${cnt[d] ? 'dot' : ''}></i></button>`; }) : ''}</div>`)}</div></div>`;
}

/* ───────── ¿Cuándo? Tarjeta emergente ───────── */
const PopHead = ({ title, close, ok, left }) => html`<div class="pop-h"><div>${left || ''}</div><h2>${title}</h2><button class=${'pop-x' + (ok ? ' ok' : '')} aria-label=${ok ? 'Listo' : 'Cerrar'} onClick=${close}><${Ic} n=${ok ? 'check' : 'x'} s=${19} w=${2.2} /></button></div>`;
const PopRow = ({ icon, c, label, on, onTap }) => html`<button class="li" aria-pressed=${!!on} onClick=${() => { tick(); onTap(); }}>${icon ? html`<${Ic} n=${icon} s=${22} w=${1.8} c=${'c-' + c} />` : ''}<span class="grow">${label}</span>${on ? html`<${Ic} n="check" s=${19} w=${2.4} />` : ''}</button>`;
function whenSheet(init, done, title = '¿Cuándo?') {
  const v = { when: init.when || null, some: !!init.some, slot: init.slot || '', time: init.time || null, repeat: init.repeat || null, rem: init.rem || 0 }, was = JSON.stringify(v);
  return openSheet({ pop: 1, title, v, body: WhenBody, onClose: () => { if (JSON.stringify(v) !== was) done({ ...v }); } });
}
function pickWhen(ids) { const t = S.tasks[ids[0]]; if (t) whenSheet(ids.length > 1 ? {} : t, v => { if (UI.sel) UI.sel = null; setWhen(ids, v); }, ids.length > 1 ? plural(ids.length, 'tarea', 'tareas') : undefined); }
// Elegir un día cierra la tarjeta; si antes se ha tocado la hora, la repetición o el aviso, espera al ✓.
// Lo que no es el día vive detrás de un botón y se abre en la misma tarjeta, una cosa cada vez
const AVISO = [[0, 'A la hora'], [10, '10 min antes'], [30, '30 min antes'], [60, '1 h antes'], [-1, 'Sin aviso']];
function WhenBody({ s, close }) {
  const [, re] = useState(0), [view, setView] = useState('day'), box = useRef(), was = useRef(null), v = s.v, T = today(), set = p => { Object.assign(v, p); re(x => x + 1); }, more = p => { s.more = 1; set(p); }, day = p => { set(p); if (!s.more) setTimeout(close, 170); };
  const r = v.repeat, wd = D(v.when || T).getDay(), dom = D(v.when || T).getDate(), eve = v.slot === 'eve', now = v.when === T;
  const base = [['No se repite', null], ['Cada día', { every: 1, unit: 'day' }], ['Laborables', { every: 1, unit: 'week', days: [1, 2, 3, 4, 5] }], ['Cada ' + WD[wd], { every: 1, unit: 'week', days: [wd] }], ['Cada mes', { every: 1, unit: 'month', dom }], ['Cada año', { every: 1, unit: 'year' }]];
  const same = x => JSON.stringify({ ...x, after: undefined }) === JSON.stringify({ ...r, after: undefined }), std = base.find(b => r ? b[1] && same(b[1]) : !b[1]);
  const setR = x => more({ repeat: x && r && r.after ? { ...x, after: true } : x, ...(x && !v.when ? { when: x.days && !x.days.includes(D(T).getDay()) ? nextDate(x, T) : T, some: false } : {}) });
  const go = to => { const e = s.el; was.current = [e.offsetHeight, ['day', 'rep', 'own', 'al'].indexOf(to) > ['day', 'rep', 'own', 'al'].indexOf(view) ? 1 : -1]; setView(to); }, pick = fn => { fn(); setTimeout(() => go('day'), 170); };
  useLayoutEffect(() => { // la tarjeta cambia de alto y el contenido entra desde su lado, a la vez
    if (!was.current) return; const [h, dir] = was.current, e = s.el; was.current = null; e._h && e._h.cancel();
    e._h = anim(e, { height: [h + 'px', e.offsetHeight + 'px'] }, { duration: SNAP_T * 1000, easing: SNAP }); anim(box.current, { opacity: [0, 1], transform: [`translateX(${dir * 26}px)`, 'none'] }, { duration: SNAP_T * 1000, easing: SNAP });
  }, [view]);
  const back = to => html`<button class="pop-x bk" aria-label="Volver" onClick=${() => go(to)}><${Ic} n="chevron-left" s=${20} w=${2.2} /></button>`, U = [['day', 'días'], ['week', 'semanas'], ['month', 'meses'], ['year', 'años']];
  const after = r ? html`<div class="li pl"><span class="grow">Contar desde que la completo</span><${Switch} on=${r.after} label="Contar desde que la completo" onFlip=${x => more({ repeat: { ...r, after: x || undefined } })} /></div>` : '';
  if (view === 'rep') return html`<${PopHead} title="Repetir" close=${close} ok=${s.more} left=${back('day')} /><div class="pop-b" key="rep" ref=${box}>
    ${base.map(([l, x]) => html`<${PopRow} key=${l} label=${l} on=${std && std[0] === l} onTap=${() => pick(() => setR(x))} />`)}
    <${PopRow} label=${std ? 'Personalizada…' : repLabel(r)} on=${!std} onTap=${() => { if (!r) setR({ every: 2, unit: 'week', days: [wd] }); go('own'); }} />${after}</div>`;
  if (view === 'own' && r) return html`<${PopHead} title="Personalizada" close=${close} ok=${s.more} left=${back('rep')} /><div class="pop-b" key="own" ref=${box}>
    <div class="stp"><span>Cada</span><button aria-label="Menos" onClick=${() => setR({ ...r, every: Math.max(1, r.every - 1) })}>−</button><b>${r.every}</b><button aria-label="Más" onClick=${() => setR({ ...r, every: Math.min(99, r.every + 1) })}>+</button></div><${Seg} cls="fill nt" label="Unidad" value=${r.unit} onPick=${u => u !== r.unit && setR({ every: r.every, unit: u, ...(u === 'week' ? { days: [wd] } : {}), ...(u === 'month' ? { dom } : {}) })} items=${U.map(([id, label]) => ({ id, label, svg: ' ' }))} />
    ${r.unit === 'week' ? html`<div class="wds">${weekdayOrder().map(d => html`<button key=${d} aria-pressed=${(r.days || []).includes(d)} class=${(r.days || []).includes(d) ? 'on' : ''} aria-label=${WD[d]} onClick=${() => { const L = (r.days || []).includes(d) ? r.days.filter(x => x !== d) : [...(r.days || []), d]; if (L.length) setR({ ...r, days: L }); }}>${WDs[d][0]}</button>`)}</div>` : ''}${after}</div>`;
  if (view === 'al') return html`<${PopHead} title="Aviso" close=${close} ok=${s.more} left=${back('day')} /><div class="pop-b" key="al" ref=${box}>
    ${AVISO.map(([n, l]) => html`<${PopRow} key=${n} label=${l} on=${v.rem === n} onTap=${() => pick(() => n !== v.rem && more({ rem: n }))} />`)}${AV.on() ? '' : html`<button class="tb act" onClick=${() => AV.enable().then(() => re(x => x + 1))}><${Ic} n="bell" s=${16} w=${2} />Activar los avisos</button>`}</div>`;
  const tile = (icon, on, label, tap) => html`<button class=${on ? 'set' : ''} onClick=${tap}><${Ic} n=${icon} s=${19} w=${1.9} /><span>${label}</span></button>`;
  return html`<${PopHead} title=${s.title} close=${close} ok=${s.more} left=${v.when || v.some ? html`<button class="rm" onClick=${() => { Object.assign(v, { when: null, some: false, slot: '', time: null, repeat: null }); close(); }}>Quitar</button>` : ''} /><div class="pop-b" key="day" ref=${box}>
    <${PopRow} icon="l-star" c="star" label="Hoy" on=${now && !eve} onTap=${() => day({ when: T, some: false, ...(eve ? { slot: '', time: null } : {}) })} />
    <${PopRow} icon="l-moon" c="moon" label="Esta noche" on=${now && eve} onTap=${() => day({ when: T, some: false, slot: 'eve', ...(v.time && slotOf(v.time) !== 'eve' ? { time: null } : {}) })} />
    <${Cal} value=${v.when} onPick=${d => day({ when: d, some: false, ...(now && eve && d !== T && !v.time ? { slot: '' } : {}) })} />
    <${PopRow} icon="l-some" c="someday" label="Algún día" on=${v.some} onTap=${() => day({ when: null, some: true, time: null, slot: '', repeat: null })} />
    <div class="tiles"><label class=${v.time ? 'set' : ''} for="w-time"><${Ic} n="clock" s=${19} w=${1.9} /><span>${v.time || 'Hora'}</span><input id="w-time" type="time" aria-label="Hora" onClick=${e => { try { e.target.showPicker(); } catch (_) { } }} value=${v.time || ''} onInput=${e => { const t = e.target.value; if (t) more({ time: t, slot: slotOf(t), when: v.when || T, some: false }); else if (v.time) more({ time: null, slot: '' }); }} />${v.time ? html`<button class="clr" aria-label="Quitar hora" onClick=${e => { e.preventDefault(); e.stopPropagation(); more({ time: null, slot: '' }); }}><${Ic} n="x" s=${12} w=${2.8} /></button>` : ''}</label>
      ${AVISOS && v.time ? tile('bell', v.rem >= 0, (AVISO.find(x => x[0] === v.rem) || [0, remOf(v.rem)])[1], () => go('al')) : ''}
      ${tile('repeat', !!r, r ? (std ? std[0] : repLabel(r)) : 'Repetir', () => go('rep'))}</div></div>`;
}
function pickDue(val, done) {
  const v = { d: val || null }; openSheet({ pop: 1, title: 'Fecha límite', onClose: () => { if (v.d !== (val || null)) done(v.d); }, body: ({ s, close }) => { const [, re] = useState(0), T = today(), set = d => { v.d = d; re(x => x + 1); setTimeout(close, 170); }; return html`<${PopHead} title=${s.title} close=${close} left=${val ? html`<button class="rm" onClick=${() => { v.d = null; close(); }}>Quitar</button>` : ''} /><div class="pop-b"><${PopRow} icon="l-star" c="star" label="Hoy" on=${v.d === T} onTap=${() => set(T)} /><${PopRow} icon="l-plan" c="upcoming" label="Mañana" on=${v.d === addDays(T, 1)} onTap=${() => set(addDays(T, 1))} /><${Cal} value=${v.d} onPick=${set} /></div>`; } });
}

/* ───────── Mover, etiquetas, emoji ───────── */
function moveSheet(cur, done, none = noneOf([cur])) {
  const is = (p, a, hd) => (cur.project || null) === p && (cur.area || null) === a && (cur.heading || null) === hd;
  openSheet({ title: 'Mover a', body: ({ close }) => { const pick = v => { tick(); close(); done(v); }, ps = openProjects(), P = p => html`<button class="li" key=${p.id} onClick=${() => pick({ project: p.id })}><span class="emo">${em1(icoOf(p))}</span><span class="grow">${p.title}</span>${is(p.id, null, null) ? html`<${Ic} n="check" w=${2.2} />` : ''}</button>${(p.headings || []).map(x => html`<button class="li sub" key=${x.id} onClick=${() => pick({ project: p.id, heading: x.id })}><span class="grow">${x.title}</span>${is(p.id, null, x.id) ? html`<${Ic} n="check" w=${2.2} />` : ''}</button>`)}`;
    return html`<div class="opts"><button class="li" onClick=${() => pick({})}><${Ic} n="inbox" s=${21} w=${1.6} /><span class="grow">${none}</span>${cur.id && is(null, null, null) ? html`<${Ic} n="check" w=${2.2} />` : ''}</button>${ps.filter(p => !S.areas[p.area]).map(P)}</div>${areas().map(a => html`<div class="opts" key=${a.id}><button class="li hd" onClick=${() => pick({ area: a.id })}><span class="emo">${em1(icoOf(a, true))}</span><span class="grow">${a.title}</span>${is(null, a.id, null) ? html`<${Ic} n="check" w=${2.2} />` : html`<small>Área</small>`}</button>${ps.filter(p => p.area === a.id).map(P)}</div>`)}<button class="dash" onClick=${() => { close(); editProject(null, {}, id => done({ project: id })); }}><${Ic} n="folder-plus" s=${18} />Nuevo proyecto</button>`; } });
}
function pickMove(ids) { moveSheet(ids.length > 1 ? {} : S.tasks[ids[0]], v => { if (UI.sel) UI.sel = null; moveTasks(ids, v); }, noneOf(ids.map(i => S.tasks[i]))); }
function pickTags(cur, done) {
  const v = { t: [...(cur || [])] }, was = v.t.join(); openSheet({ title: 'Etiquetas', onClose: () => v.t.join() !== was && done(v.t), body: () => { const [, re] = useState(0), L = [...new Set([...Q.tags().map(x => x[0]), ...v.t])]; const add = e => { const n = e.target.value.trim().replace(/^#/, '').replace(/\s+/g, '-'); if (n) { if (!v.t.includes(n)) v.t.push(n); e.target.value = ''; re(x => x + 1); } };
    return html`<label class="find in"><${Ic} n="tag" s=${17} w=${2} /><input id="n-tag" aria-label="Nueva etiqueta" placeholder="Nueva etiqueta" autocomplete="off" autocapitalize="none" enterkeyhint="done" onKeyDown=${e => e.key === 'Enter' && add(e)} onBlur=${add} /></label><div class="chips ctr pad">${L.length ? L.map(t => html`<button key=${t} class=${'chip' + (v.t.includes(t) ? ' on' : '')} aria-pressed=${v.t.includes(t)} onClick=${() => { v.t = v.t.includes(t) ? v.t.filter(x => x !== t) : [...v.t, t]; tick(); re(x => x + 1); }}>#${t}</button>`) : html`<p class="note">Escribe la primera, por ejemplo «casa» o «recados».</p>`}</div>`; } });
}
let lastPick = 'ico'; // recuerda si la última vez se eligió icono o emoji
const BAR = [[':nav-hoy', 'casa hoy inicio hogar'], [':nav-proyectos', 'proyectos panel columnas'], [':nav-ajustes', 'ajustes engranaje']];
const ICONS_ALL = [['De la barra', BAR], ...GLYPH_SETS.map(([g, L]) => [g, L.map(([n, k]) => [':' + n, k])])];
const wordsOf = t => plain(t || '').split(/[^a-z0-9]+/).filter(w => w.length > 2);
// puntúa lo escrito contra las palabras de cada icono; el singular y el plural valen igual
function findIcons(text, loose) {
  const W = wordsOf(text).map(w => w.length > 4 ? w.replace(/(es|s)$/, '') : w); if (!W.length) return [];
  return ICONS_ALL.flatMap(x => x[1]).map(([id, k]) => { const K = plain(k).split(' '); let n = 0; for (const w of W) { const i = K.findIndex(x => loose ? x.startsWith(w) : x === w || x.startsWith(w) && w.length > 3 && x.length - w.length < 3); if (i >= 0) n += 10 - Math.min(i, 6) + (K[i] === w ? 4 : 0); else if (loose) return null; } return n ? [id, k, n] : null; }).filter(Boolean).sort((a, b) => b[2] - a[2]);
}
// todos los emojis del teclado: se cargan la primera vez que hacen falta
let emoReady = null;
const loadEmojis = () => emoReady = emoReady || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'emojis.js'; s.onload = () => ok(readEmojis()); s.onerror = () => { emoReady = null; s.remove(); no(); }; document.head.append(s); });
function readEmojis() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 24; const g = cv.getContext('2d', { willReadFrequently: true }); g.font = '18px "Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textBaseline = 'top';
  const ink = e => { g.clearRect(0, 0, 24, 24); g.fillText(e, 0, 2); return g.getImageData(0, 0, 24, 24).data.join(); }, blank = ink('\u{1FFFE}'), W = g.measureText('😀').width;
  const drawn = e => g.measureText(e).width < W * 1.4 && ink(e) !== blank;
  return EMOJI_SETS.map(([name, s]) => [name, s.split('\n').map(l => { const i = l.indexOf(' '), m = /^(.+?)(\+?)(\*?)$/u.exec(l.slice(0, i)); return { e: m[1], tone: !!m[2], fresh: !!m[3], k: l.slice(i + 1) }; }).filter(x => !x.fresh || drawn(x.e))]);
}
const TONES = ['', '🏻', '🏼', '🏽', '🏾', '🏿'], CATS = ['smiley', 'paw-print', 'fork-knife', 'soccer-ball', 'airplane-tilt', 'lightbulb', 'heart', 'flag'];
const skin = (x, t) => { if (!t || !x.tone) return x.e; const c = [...x.e]; c.splice(1, c[1] === '\uFE0F' ? 1 : 0, t); return c.join(''); };
function findEmojis(sets, text, loose) {
  const W = plain(text).split(/[^a-z0-9ñ]+/).filter(w => w.length > (loose ? 0 : 2)); if (!W.length) return [];
  return sets.flatMap(x => x[1]).map(x => { const K = x.k.split(' '); let n = 0; for (const w of W) { const i = K.findIndex(k => loose ? k.startsWith(w) : k === w || k === w.replace(/s$/, '')); if (i >= 0) n += 10 - Math.min(i, 8) + (K[i] === w ? 4 : 0); else if (loose) return null; } return n ? [x, n] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function Emojis({ pick, cur, title }) {
  const [sets, setSets] = useState(null), [bad, setBad] = useState(false), [q, setQ] = useState(''), [tone, setTone] = useState(S.settings.tone || 0), box = useRef();
  const get = () => { setBad(false); loadEmojis().then(setSets, () => setBad(true)); }; useEffect(get, []);
  const near = useMemo(() => sets ? findEmojis(sets, title).slice(0, 14) : [], [sets]), cols = Math.max(6, Math.floor((Math.min(innerWidth, 560) - 32) / 46));
  // cada grupo es un solo bloque de texto: dos mil botones aparecen sin tirones
  const grid = L => html`<div class="emos all" dangerouslySetInnerHTML=${{ __html: L.map(x => { const e = skin(x, TONES[tone]); return `<button data-e="${e}" aria-label="${x.k}"${e === cur ? ' class="on"' : ''}>${e}</button>`; }).join('') }}></div>`;
  const hits = sets && q.trim() ? findEmojis(sets, q, true).slice(0, 200) : null;
  const type = e => { const m = e.target.value.trim().match(LEAD); if (m) { e.target.blur(); return pick(m[1]); } setQ(e.target.value); };
  const jump = i => { const sc = box.current.closest('.sheet-body'), s = $$('section', box.current)[i]; tick(); const go = () => sc.scrollTop += s.getBoundingClientRect().top - box.current.querySelector('.find').getBoundingClientRect().bottom - 4; go(); requestAnimationFrame(go); };
  return html`<div class="emb" ref=${box} onClick=${e => { const b = e.target.closest('[data-e]'); b && pick(b.dataset.e); }}>
    <label class="find in"><${Ic} n="search" s=${17} w=${2} /><input id="n-emo" aria-label="Buscar emoji" placeholder="Busca o escribe un emoji" autocomplete="off" autocapitalize="none" enterkeyhint="search" onInput=${type} onKeyDown=${e => e.key === 'Enter' && e.target.blur()} /></label>
    ${bad ? html`<${Empty} big="No se han podido cargar" small="Comprueba la conexión." act="Reintentar" onAct=${get} />` : !sets ? html`<div class="emw"></div>` : hits ? hits.length ? grid(hits) : html`<${Empty} big="Sin emojis para eso" small="Prueba con otra palabra." />` : html`
      <div class="tones" role="radiogroup" aria-label="Tono de piel">${TONES.map((t, i) => html`<button key=${i} role="radio" aria-checked=${tone === i} aria-label=${i ? 'Tono ' + i : 'Sin tono'} class=${tone === i ? 'on' : ''} onClick=${() => { tick(); setTone(i); setPref({ tone: i }); }}>${'✋' + t}</button>`)}</div>
      ${near.length ? html`<h3>Sugeridos</h3>${grid(near)}` : ''}
      ${sets.map(([n, L]) => html`<section key=${n} style=${`contain-intrinsic-size:auto ${Math.ceil(L.length / cols) * 48 + 36}px`}><h3>${n}</h3>${grid(L)}</section>`)}
      <nav class="cats" aria-label="Grupos">${sets.map(([n], i) => html`<button key=${n} aria-label=${n} onClick=${() => jump(i)}>${em1(':' + CATS[i])}</button>`)}</nav>`}</div>`;
}
function pickEmoji(done, none = true, title = '', cur = '') {
  openSheet({ title: 'Icono', tall: true, left: none ? ['Ninguno', c => { c(); done(''); }] : null, body: ({ close }) => {
    const [tab, setTab] = useState(lastPick), [q, setQ] = useState(''), box = useRef(), pick = e => { tick(); close(); done(e); };
    const near = useMemo(() => findIcons(title).slice(0, 12), []), hits = plain(q).trim().length > 1 ? findIcons(q, true) : null;
    const grid = L => html`<div class="glyphs">${L.map(([id, k]) => html`<button key=${id} class=${id === cur ? 'on' : ''} aria-label=${k.split(' ')[0]} aria-pressed=${id === cur} onClick=${() => pick(id)}>${em1(id)}</button>`)}</div>`;
    return html`<div class="pk" ref=${box}><${Seg} cls="fill nt" label="Tipo de icono" value=${tab} onPick=${x => { if (x === tab) return; lastPick = x; setTab(x); }} items=${[{ id: 'ico', label: 'Iconos', svg: ' ' }, { id: 'emo', label: 'Emojis', svg: ' ' }]} />
      ${tab === 'ico' ? html`<label class="find in" key="fi"><${Ic} n="search" s=${17} w=${2} /><input id="q-ico" aria-label="Buscar icono" placeholder="Busca: tren, cena, foto…" autocomplete="off" autocapitalize="none" enterkeyhint="search" onInput=${e => setQ(e.target.value)} onKeyDown=${e => e.key === 'Enter' && e.target.blur()} /></label>
        ${hits ? hits.length ? grid(hits) : html`<${Empty} big="Sin iconos para eso" small="Prueba con otra palabra o elige un emoji." />` : html`${near.length ? html`<h3>Sugeridos</h3>${grid(near)}` : ''}${ICONS_ALL.map(([g, L]) => html`<section key=${g}><h3>${g}</h3>${grid(L)}</section>`)}`}`
      : html`<${Emojis} key="em" pick=${pick} cur=${cur} title=${title} />`}</div>`;
  } });
}

/* ───────── Menú contextual ───────── */
function menu(at, items) { const b = at.getBoundingClientRect(); UI.menu = { b, from: document.activeElement, items: items.filter(Boolean), id: uid(), fab: at.classList.contains('fab') }; commit({ anim: false }); }
const closeMenu = () => { ghostOut($('.menu:not([data-ghost])'), 'scale(.94)', 140); const from = UI.menu && UI.menu.from; UI.menu = null; commit({ anim: false }); focusBack(from); };
function Menu() {
  const ref = useRef(), m = UI.menu;
  useLayoutEffect(() => { const e = ref.current, W = innerWidth, H = innerHeight, w = e.offsetWidth, hh = e.offsetHeight, up = m.b.bottom + hh + 16 > H, x = clamp(m.b.width > 200 ? m.b.left + 28 : m.b.right - w, 12, W - w - 12), y = up ? Math.max(12, m.b.top - hh - 8) : m.b.bottom + 8; e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.transformOrigin = `${clamp((m.b.width > 200 ? m.b.left + 60 : m.b.left + m.b.width / 2) - x, 10, w - 10)}px ${up ? '100%' : '0'}`; anim(e, { opacity: [0, 1], transform: ['scale(.7)', 'none'] }, { easing: BOUNCE, duration: BOUNCE_T * 900 }); const f = $('button', e); f && f.focus({ preventScroll: true }); }, []);
  return html`<div class="layer top"><div class="scrim clear" onPointerDown=${e => { e.preventDefault(); hush(); closeMenu(); }}></div><div class="menu" role="menu" ref=${ref}>${m.items.map(i => html`<button role="menuitem" class=${i.danger ? 'danger' : ''} onClick=${() => { closeMenu(); i.fn(); }}><${Ic} n=${i.icon} s=${19} w=${1.8} />${i.label}</button>`)}</div></div>`;
}
function openRowMenu(id, el) {
  const t = S.tasks[id]; if (!t) return; const T = today(), isT = t.when ? t.when <= T : t.due && t.due <= T;
  menu(el, [{ icon: 'calendar-days', label: 'Programar', fn: () => pickWhen([id]) }, isT ? { icon: 'sunrise', label: 'Pasar a mañana', fn: () => setWhen([id], { when: addDays(T, 1) }) } : { icon: 'sun', label: 'Pasar a hoy', fn: () => setWhen([id], { when: T }) }, { icon: 'folder', label: 'Mover', fn: () => pickMove([id]) }, { icon: 'copy', label: 'Duplicar', fn: () => { closeTask(false); duplicate(id); } }, { icon: 'square-check-big', label: 'Seleccionar', fn: () => startSel(id) }, { icon: 'trash-2', label: 'Eliminar', danger: 1, fn: () => { closeTask(false); trashTasks([id]); } }]);
}
function projectMenu(p, el) {
  const up = (label, patch) => tx(label, put => put('projects', p.id, patch));
  menu(el, [{ icon: 'pencil', label: 'Editar proyecto', fn: () => editProject(p) }, { icon: 'flag', label: 'Fecha límite', fn: () => pickDue(p.due, d => up(null, { due: d })) }, { icon: 'heading', label: 'Añadir sección', fn: () => addHeading(p.id) }, p.some ? { icon: 'layers', label: 'Activar', fn: () => up('Proyecto activo', { some: false }) } : { icon: 'archive', label: 'Dejar para algún día', fn: () => up('Aparcado para algún día', { some: true }) }, { icon: 'copy', label: 'Duplicar', fn: () => push('project', dupProject(p.id)) }, p.done ? { icon: 'rotate-ccw', label: 'Reabrir', fn: () => up('Proyecto reabierto', { done: null }) } : { icon: 'circle-check', label: 'Completar proyecto', fn: () => { const n = progress(p.id).left; up('Proyecto terminado' + (n ? `, ${n} sin hacer` : ''), { done: Date.now() }); back(); } }, { icon: 'trash-2', label: 'Eliminar', danger: 1, fn: () => { up('Proyecto en la papelera', { trash: Date.now() }); back(); } }]);
}
function headingMenu(p, x, el) {
  const hs = p.headings, i = hs.findIndex(q => q.id === x.id), mv = n => tx(null, put => { const L = hs.slice(); L.splice(i + n, 0, L.splice(i, 1)[0]); put('projects', p.id, { headings: L }); }, { anim: false });
  menu(el, [{ icon: 'pencil', label: 'Renombrar', fn: () => { UI.edit = x.id; commit({ anim: false }); } }, i > 0 && { icon: 'arrow-up', label: 'Subir', fn: () => mv(-1) }, i < hs.length - 1 && { icon: 'chevron-down', label: 'Bajar', fn: () => mv(1) }, { icon: 'folder', label: 'Convertir en proyecto', fn: () => { const n = newProject({ title: x.title, area: p.area, color: p.color }); tx('Sección convertida en proyecto', put => { put('projects', n.id, n); Q.project(p.id).filter(t => t.heading === x.id).forEach(t => put('tasks', t.id, { project: n.id, heading: null })); put('projects', p.id, { headings: hs.filter(q => q !== x) }); }); } }, { icon: 'trash-2', label: 'Eliminar sección', danger: 1, fn: () => tx('Sección eliminada', put => { Q.project(p.id).filter(t => t.heading === x.id).forEach(t => put('tasks', t.id, { heading: null })); put('projects', p.id, { headings: hs.filter(q => q.id !== x.id) }); }) }]);
}
function areaMenu(a, el) { menu(el, [{ icon: 'pencil', label: 'Editar área', fn: () => editArea(a) }, { icon: 'folder-plus', label: 'Nuevo proyecto', fn: () => editProject(null, { area: a.id }) }, { icon: 'trash-2', label: 'Eliminar área', danger: 1, fn: () => { tx('Área eliminada', put => { all('projects').filter(p => p.area === a.id).forEach(p => put('projects', p.id, { area: null })); all('tasks').filter(t => t.area === a.id).forEach(t => put('tasks', t.id, { area: null })); put('areas', a.id, null); }, { anim: false }); back(); } }]); }
function trashMenu(t, k) { const kids = k === 'projects' ? all('tasks').filter(x => x.project === t.id) : []; actions(t.title || 'Sin título', [{ icon: 'undo-2', label: 'Restaurar', fn: () => { const p = k === 'tasks' && t.project && S.projects[t.project], b = p && p.trash; tx(b ? 'Restaurada con su proyecto' : k === 'projects' ? 'Restaurado' : 'Restaurada', put => { put(k, t.id, { trash: null, ...(k === 'tasks' && t.project && !p ? { project: null, heading: null } : {}) }); if (b) put('projects', p.id, { trash: null }); }); } }, { icon: 'trash-2', label: 'Eliminar para siempre', danger: 1, fn: () => tx('Eliminada', put => { kids.forEach(x => put('tasks', x.id, null)); put(k, t.id, null); }) }]); }
function emptyTrash() { const L = Q.trash(); actions('Vaciar la papelera', [{ icon: 'trash-2', label: `Eliminar ${plural(L.length, 'elemento', 'elementos')}`, danger: 1, fn: () => tx('Papelera vacía', put => L.forEach(t => { if (t.isProject) all('tasks').filter(x => x.project === t.id).forEach(x => put('tasks', x.id, null)); put(t.isProject ? 'projects' : 'tasks', t.id, null); })) }], 'Se borran para siempre. Tendrás unos segundos para deshacerlo.'); }

/* ───────── Selección múltiple ───────── */
function startSel(id) { closeTask(false); UI.sel = new Set(id ? [id] : []); commit({ anim: false }); }
const endSel = () => { UI.sel = null; commit({ anim: false }); };
function SelBar() {
  const bar = useRef(); useLayoutEffect(() => { const el = bar.current; return () => ghostOut(el, 'translateY(120%)', 220); }, []);
  const n = UI.sel.size, ids = [...UI.sel], B = (i, l, fn) => html`<button aria-label=${l} disabled=${!n} onClick=${fn}><${Ic} n=${i} s=${21} w=${1.8} /><small>${l}</small></button>`;
  return html`<div class="selbar" role="toolbar" aria-label="Selección" inert=${UI.sheets.length || UI.menu ? true : null} ref=${bar}><div class="sb-h"><button class="tb" onClick=${endSel}>Cancelar</button><b>${n ? plural(n, 'seleccionada', 'seleccionadas') : 'Toca las tareas'}</b><button class="tb" onClick=${() => { const A = [...new Set($$('.page:not([hidden])').pop().querySelectorAll('.row:not(.ghost)'))].map(r => r.dataset.id), O = A.filter(i => S.tasks[i] && !S.tasks[i].done), L = O.length ? O : A; UI.sel = n === L.length ? new Set() : new Set(L); commit({ anim: false }); }}>Todas</button></div><div class="sb-b">${B('check', 'Hecha', () => { UI.sel = null; doneMany(ids); })}${B('calendar-days', 'Programar', () => pickWhen(ids))}${B('folder', 'Mover', () => pickMove(ids))}${B('tag', 'Etiquetar', () => pickTags([], v => { UI.sel = null; tx('Etiquetas añadidas', put => ids.forEach(i => put('tasks', i, { tags: [...new Set([...(S.tasks[i].tags || []), ...v])] }))); }))}${B('trash-2', 'Eliminar', () => { UI.sel = null; trashTasks(ids); })}</div></div>`;
}

/* ───────── Tarjeta de tarea nueva: dentro de la página ───────── */
// La lista abre un hueco donde irá la tarea y la tarjeta se coloca justo encima, por delante del velo. La tarjeta nace
// en su sitio definitivo; si el teclado fuera a taparla, lo que se desplaza es la página.
function seatFor(at) { // at: { n, end } al soltar el botón + entre dos tareas; si no, el primer sitio de la página
  const pg = $$('.page:not([hidden])').pop(), sc = $('.scroll', pg), wr = $('.wrap', sc), list = $('.list', pg), bar = $('.bar', sc);
  const n = at ? at.n : list || [...wr.children].find(x => !x.matches('header, .find')) || wr.lastElementChild, prop = at ? (at.end ? 'marginBottom' : 'marginTop') : list ? 'paddingTop' : 'marginTop';
  const b = n.getBoundingClientRect(), R = (n.closest('.card') || n).getBoundingClientRect(), base = parseFloat(getComputedStyle(n)[prop]) || 0, st = parseFloat(getComputedStyle(wr).paddingTop) || 0;
  return { pg, sc, wr, n, prop, base, y: at && at.end ? b.bottom + 6 : b.top + 6, x: R.left - 4, w: R.width + 8, low: bar ? bar.getBoundingClientRect().bottom - 4 : Math.max(12, st - 8), lim: bar ? bar.getBoundingClientRect().bottom : Math.max(0, st - 20), above: [...[...wr.children].filter(x => !x.contains(n)), ...$$('.main > .seg, .list .row, .list .g-head', wr)].filter(x => x !== n && x.getBoundingClientRect().bottom <= b.top + 1), from: sc.scrollTop };
}
const veil = (n, off) => { if (n.hasAttribute('data-off') === off) return; n.toggleAttribute('data-off', off); anim(n, { opacity: off ? [1, 0] : [0, 1] }, { duration: 200, easing: 'ease-out' }); };
let KB = 0; try { KB = +localStorage.getItem('trazo:kb') || 0; } catch (e) { } // lo que ocupa el teclado, aprendido la última vez
function sit(c, el, bg, inn) {
  const s = c.seat, vv = window.visualViewport, touch = matchMedia('(pointer: coarse)').matches; let h = 0, known = false;
  const room = () => known ? vv.height + vv.offsetTop - 4 : !touch ? innerHeight - 24 : KB ? innerHeight - KB - 4 : innerHeight * .53; // hasta dónde llega lo visible con el teclado abierto
  // tarjeta, hueco y desplazamiento van a su sitio definitivo a la vez; la página recorre la diferencia en un único movimiento
  const place = extra => slide(s.pg, () => {
    let top = Math.round(Math.max(s.low, Math.min(s.top ?? s.y, room() - h - extra + 2))), to = Math.max(0, s.from + s.y - top); s.n.style[s.prop] = s.base + h + 18 + 'px'; if (top === s.top) return;
    // si hay que subir la página, lo de arriba sale entero o se queda entero: nada asoma a medias por el borde
    const now = s.sc.scrollTop, cut = to > s.from && s.above.map(n => n.getBoundingClientRect()).find(r => r.top + now - to < s.lim - 10 && r.bottom + now - to > s.lim + 2);
    if (cut) { const more = Math.min(Math.ceil(cut.bottom + now - to - s.lim), top - s.low); if (more > 0) { to += more; top -= more; } }
    // con pocas tareas la página no da para subir tanto: se le da ese alto mínimo mientras la tarjeta está abierta
    if (to) s.wr.style.minHeight = s.wr._min = Math.ceil(to + s.sc.clientHeight - (s.wr.getBoundingClientRect().top - s.sc.getBoundingClientRect().top + now)) + 'px';
    s.sc.scrollTop = to; s.top = top + Math.max(0, Math.round(to - s.sc.scrollTop)); el.style.top = s.top + 'px'; // la tarjeta va siempre pegada a su hueco
    s.above.forEach(n => veil(n, s.sc.scrollTop > s.from && n.getBoundingClientRect().bottom <= s.lim + 2)); // lo que ha salido no se queda debajo del reloj
  });
  // la tarjeta se queda donde nace y lo de arriba, a la vista: si notas o título crecen hasta el teclado, se desplazan por dentro
  const fitIn = () => {
    const f = $$('textarea', el).reverse(); f.forEach(n => { n.style.maxHeight = ''; }); let over = s.y + el.offsetHeight - room(); if (over <= 0) return;
    const L = f.map(n => [n, n.offsetHeight, parseFloat(getComputedStyle(n).lineHeight) * (n.id === 'q-title' ? 1 : 2) + 20]), can = L.reduce((x, [, a, b]) => x + Math.max(0, a - b), 0); if (over > can) return; // no hay sitio ni recogida: se mueve la página
    L.forEach(([n, a, b]) => { const c = Math.min(over, Math.max(0, a - b)); if (c > 0) { n.style.maxHeight = a - c + 'px'; over -= c; if (n === document.activeElement && n.selectionEnd === n.value.length) n.scrollTop = n.scrollHeight; } });
  };
  Object.assign(el.style, { left: s.x + 'px', right: 'auto', width: s.w + 'px', maxWidth: 'none', margin: 0 }); h = el.offsetHeight;
  place(0);
  const grow = () => { fitIn(); const n = el.offsetHeight; if (n === h) return; h = n; place(0); };
  const view = () => { known = vv.height < innerHeight - 120; if (!known) return; const k = Math.round(innerHeight - vv.height - vv.offsetTop); if (k !== KB) { KB = k; try { localStorage.setItem('trazo:kb', k); } catch (e) { } } fitIn(); h = el.offsetHeight; if (s.top + h > room()) place(0); }; // sólo se aparta si de verdad la tapa
  // al girar el teléfono se vuelve a sentar en la página ya recolocada
  let W = innerWidth; const turn = () => { if (innerWidth === W) return; W = innerWidth; s.n.style[s.prop] = s.wr._min = s.wr.style.minHeight = ''; s.above.forEach(n => n.removeAttribute('data-off')); s.sc.scrollTop = 0; Object.assign(s, seatFor(c.at), { top: undefined }); Object.assign(el.style, { left: s.x + 'px', width: s.w + 'px' }); $$('textarea', el).forEach(fit); h = el.offsetHeight; place(0); };
  addEventListener('resize', turn);
  const ro = new ResizeObserver(grow); ro.observe(el); vv && vv.addEventListener('resize', view);
  bg.style.transformOrigin = '50% 0'; anim(bg, { opacity: [0, 1, 1], transform: ['scale(.98,.86)', 'none'] }, { duration: SNAP_T * 1000, easing: SNAP }); inn.animate({ opacity: [0, 1] }, { duration: 180, delay: 50, easing: 'ease-out', fill: 'backwards' });
  return () => { ro.disconnect(); removeEventListener('resize', turn); vv && vv.removeEventListener('resize', view); };
}
function unseat(c) { // el hueco se cierra y la tarea guardada aparece ya en su lugar
  const s = c.seat; s.above.forEach(n => veil(n, false)); slide(s.pg, () => { const now = s.sc.scrollTop; s.n.style[s.prop] = s.wr._min = s.wr.style.minHeight = ''; if (c.put) c.put(); commit({ anim: false }); s.sc.scrollTop = c.put ? Math.min(now, s.from) : s.from; });
}

/* ───────── Tarjeta superior: siempre por encima del teclado ───────── */
let lastFocus = null;
function openCard(c, focus) { if (UI.open) { closeTask(false); commit({ anim: false }); } lastFocus = document.activeElement; c.id = uid(); UI.card = c; commit({ anim: false }); const i = $(focus); if (i) { i.focus({ preventScroll: true }); const n = i.value.length; try { i.setSelectionRange(n, n); } catch (e) { } } }
function closeCard() { const c = UI.card; if (!c || c.out) return; c.out = 1; const el = $('.tcard'), sc = $('.scrim.k'); document.activeElement && document.activeElement.blur(); if (c.seat) unseat(c); const fin = () => { if (UI.card === c) { UI.card = null; commit({ anim: false }); focusBack(lastFocus); } }; if (!el) return fin(); if (c.seat && c.put) $('.tin', el).animate({ opacity: [1, 0] }, { duration: 80, easing: 'ease-out', fill: 'forwards' }); anim(sc, { opacity: [1, 0] }, { duration: 200, easing: 'ease-out', fill: 'forwards' }); anim(el, { opacity: [1, 0], ...(c.seat ? {} : { transform: ['none', 'translateY(-14px) scale(.96)'] }) }, { duration: 170, easing: 'ease-in', fill: 'forwards' }).onfinish = fin; }
function TCard({ c }) {
  // sólo se mueve el fondo: si se escalara la tarjeta entera, el cursor de iOS aparecería primero donde nace la animación
  const el = useRef(), bg = useRef(), inn = useRef();
  useLayoutEffect(() => {
    if (c.seat) return sit(c, el.current, bg.current, inn.current);
    const f = $('.fab'), b = f && f.getBoundingClientRect(), r = el.current.getBoundingClientRect();
    bg.current.style.transformOrigin = b ? `${b.left + b.width / 2 - r.left}px ${b.top + b.height / 2 - r.top}px` : '50% 100%';
    anim(bg.current, { opacity: [0, 1, 1], transform: ['scale(.35)', 'none'] }, { easing: BOUNCE, duration: BOUNCE_T * 1000 });
    inn.current.animate({ opacity: [0, 0, 1] }, { duration: 260, easing: 'ease-out' });
  }, []);
  return html`<div class="layer top" inert=${UI.sheets.length ? true : null}><div class=${'scrim k' + (c.seat ? ' soft' : '')} onPointerDown=${e => { e.preventDefault(); hush(); c.leave ? c.leave() : closeCard(); }}></div><div class="tcard" role="dialog" aria-modal="true" aria-label=${c.title} ref=${el}><i class="tbg" ref=${bg}></i><div class="tin" ref=${inn}><${c.body} c=${c} /></div></div></div>`;
}

function here() { // lo que se crea hereda el lugar donde estás
  const p = topOf(); if (p) return p.type === 'project' ? { project: p.id } : p.type === 'area' ? { area: p.id } : p.type === 'someday' ? { some: true } : p.type === 'upcoming' ? { when: addDays(today(), 1) } : {};
  return UI.tab === 'hoy' && UI.seg !== 'loose' ? { when: UI.day < today() ? today() : UI.day } : {};
}
function openQuick(preset, at) {
  const hoy = UI.tab === 'hoy' && !topOf();
  if (hoy && UI.seg !== 'loose' && (UI.seg === 'done' || UI.day < today())) { if (UI.day < today()) UI.day = today(); UI.seg = 'todo'; commit({ anim: false }); } // la tarea va a la lista de lo pendiente
  const p = { ...here(), ...preset }, fld = hoy && UI.seg === 'todo' ? 'dord' : 'ord';
  if (p[fld] == null) { const L = fld === 'dord' ? Q.day(UI.day) : openTasks(); if (L.length) p[fld] = Math.min(...L.map(t => t[fld] ?? t.ord)) - 1000; } // se queda la primera, donde estaba la tarjeta
  openCard({ title: 'Nueva tarea', body: Quick, preset: p, at, seat: seatFor(at) }, '#q-title');
}
function fabTap(el) { // dentro de un proyecto o una lista, + crea una tarea ahí; en las páginas principales y las áreas se elige qué crear
  const p = topOf(); if (p && p.type !== 'area') return openQuick({});
  menu(el, [{ icon: 'circle-check', label: 'Nueva tarea', fn: () => openQuick({}) }, { icon: 'folder-plus', label: 'Nuevo proyecto', fn: () => editProject(null, p ? { area: p.id } : {}) }, !p && { icon: 'square-dashed', label: 'Nueva área', fn: () => editArea() }]);
}
function Quick({ c }) {
  const [text, setText] = useState(c.text || ''), [man, setMan] = useState({}), [ign, setIgn] = useState([]), nref = useRef('');
  const calc = text => { // se recalcula al guardar, por si se teclea más rápido de lo que se pinta
    const pr = parseText(text, ign), pp = { ...pr.patch }; if (pp._impliedWhen && c.preset.when) delete pp.when; delete pp._impliedWhen;
    const val = { ...c.preset, ...pp, ...man }; if (val.when) val.some = false; if (pp.project && !man.project) { val.area = null; val.heading = null; } if (pp.area && !('project' in man)) val.project = null; val.tags = [...new Set([...(pp.tags || []), ...(man.tags || [])])];
    const m = pr.title.match(LEAD), title = m && pr.title.length > m[0].length ? pr.title.slice(m[0].length) : pr.title, em = man.emoji === '-' ? '' : man.emoji || (m && m[1]) || (S.settings.autoEmoji ? guessIcon(title) : '');
    return { pr, m, val, title, em };
  }, { pr, val, em, title } = calc(text);
  c.text = text;
  const save = () => {
    const now = $('#q-title').value.replace(/\n/g, ' '); if (!now.trim() && !nref.current.trim()) return closeCard();
    const { m, val, title } = calc(now), t = newTask({ ...val, title, notes: nref.current, emoji: man.emoji || (m && m[1]) || '' }); if (t.time && t.when) t.dord = timedOrder(t);
    tick(); const seen = t.when ? (t.when === UI.day || (UI.day === today() && t.when <= UI.day)) && UI.tab === 'hoy' && !UI.stack.length : false;
    c.put = () => { S.tasks[t.id] = t; touch('tasks/' + t.id); }; if (!c.seat) c.put();
    const inCtx = seen || (UI.stack.length && (t.project && UI.stack[UI.stack.length - 1].id === t.project || t.area && UI.stack[UI.stack.length - 1].id === t.area));
    closeCard(); if (!inCtx) { const w = t.when ? para(t.when) : 'en ' + (t.some ? 'Algún día' : (S.projects[t.project] || S.areas[t.area] || { title: 'Entrada' }).title); toast('Guardada ' + w, () => { delete S.tasks[t.id]; touch('tasks/' + t.id); commit(); }); }
  };
  c.leave = save;
  const raw = {}; pr.tokens.forEach(t => raw[t.kind === 'time' || t.kind === 'slot' ? 'when' : t.kind] = [...(raw[t.kind === 'time' || t.kind === 'slot' ? 'when' : t.kind] || []), t.raw]);
  const where = S.projects[val.project] || S.areas[val.area], chips = chipsOf(val).filter(x => x.k !== 'move' || raw.project).map(x => { const k = x.icon === 'repeat' ? 'repeat' : x.k === 'tags' ? 'tag' : x.k === 'move' ? 'project' : x.k; const auto = raw[k] && !(x.k in { when: 1 } && 'when' in man); return { ...x, auto: auto ? raw[k] : null }; });
  // sólo se fija lo que se ha tocado en el calendario: la hora que escribas después sigue valiendo
  const acts = { when: () => { const was = { when: val.when || null, some: !!val.some, slot: val.slot || '', time: val.time || null, repeat: val.repeat || null, rem: val.rem || 0 }; whenSheet(val, v => setMan(s => ({ ...s, ...Object.fromEntries(Object.entries(v).filter(([k, x]) => JSON.stringify(x) !== JSON.stringify(was[k]))) }))); }, due: () => pickDue(val.due, d => setMan(s => ({ ...s, due: d }))), move: () => moveSheet(val, v => setMan(s => ({ ...s, project: v.project || null, area: v.area || null, heading: v.heading || null }))), tags: () => pickTags(val.tags, v => setMan(s => ({ ...s, tags: v }))) };
  return html`<div class="q-top"><button class="ed-emo" aria-label="Elegir icono" onClick=${() => pickEmoji(e => setMan(s => ({ ...s, emoji: e || '-' })), true, title, em)}>${em1(em) || html`<${Ic} n="smile" s=${19} />`}</button><textarea id="q-title" rows="1" placeholder="Nueva tarea" aria-label="Nueva tarea" enterkeyhint="done" ref=${once(c.text || '')} onInput=${e => { fit(e.target); setText(e.target.value.replace(/\n/g, ' ')); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { e.stopPropagation(); closeCard(); } }}></textarea></div>
    <textarea id="q-notes" class="ed-no" rows="1" placeholder="Notas" aria-label="Notas" ref=${once('')} onInput=${e => { fit(e.target); nref.current = e.target.value; }}></textarea>
    <div class="q-chips"><${Chips} list=${chips} onTap=${(k, x) => x.auto ? setIgn([...ign, ...x.auto]) : acts[k]()} /></div>
    <div class="ed-bar q-bar"><button aria-label="Programar" onClick=${acts.when}><${Ic} n="calendar-days" s=${16} w=${2} /></button><button aria-label="Fecha límite" onClick=${acts.due}><${Ic} n="flag" s=${16} w=${2} /></button><button aria-label="Etiquetas" onClick=${acts.tags}><${Ic} n="tag" s=${16} w=${2} /></button><s></s><button class="dest" onClick=${acts.move}><${Ic} n=${where ? 'folder' : 'inbox'} s=${16} w=${2} /><span>${where ? where.title : noneOf([val])}</span></button><button class="send" aria-label="Guardar tarea" disabled=${!text.trim()} onClick=${save}><${Ic} n="arrow-up" s=${20} w=${2.4} /></button></div>`;
}

/* ───────── Fichas de proyecto, área y perfil ───────── */
function editProject(p, preset = {}, done) {
  openCard({ title: p ? 'Editar proyecto' : 'Nuevo proyecto', body: ({ c }) => {
    const [v, set] = useState(p ? { ...p } : { title: '', emoji: '', color: all('projects').length % 7 + 1, area: null, due: null, ...preset }), up = x => set(o => ({ ...o, ...x })), em = icoOf({ ...v, headings: 1 });
    const save = out => { const t = $('#p-title').value.replace(/\n/g, ' ').trim(); if (!t) return closeCard(); const n = p ? { title: t, emoji: autoIco(v) ? '' : v.emoji, own: !!v.own, color: v.color, area: v.area, due: v.due } : newProject({ title: t, emoji: autoIco(v) ? '' : v.emoji, own: !!v.own, color: v.color, area: v.area, due: v.due }); const id = p ? p.id : n.id; closeCard(); if (p) { const ti = $('#pt-' + id); if (ti) { ti.value = t; fit(ti); } } tx(out === true && !p ? 'Proyecto creado' : null, put => put('projects', id, n)); if (done) done(id); else if (!p && out !== true) setTimeout(() => push('project', id), 150); };
    c.leave = () => save(true);
    return html`<div class="q-top"><button class="bub lg" aria-label="Elegir icono" style=${`background:${TINT[v.color]}`} onClick=${() => pickEmoji(e => up({ emoji: e, own: true }), false, v.title, em)}>${em1(em)}</button><textarea id="p-title" rows="1" placeholder="Nombre del proyecto" aria-label="Nombre del proyecto" enterkeyhint="done" ref=${once(v.title)} onInput=${e => { fit(e.target); up({ title: e.target.value.replace(/\n/g, ' ') }); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') closeCard(); }}></textarea></div>
      <div class="tints" role="radiogroup" aria-label="Color">${TINT.map((t, i) => html`<button key=${i} role="radio" aria-checked=${v.color === i} aria-label=${'Color ' + (i + 1)} class=${v.color === i ? 'on' : ''} style=${`background:${t}`} onClick=${() => up({ color: i })}></button>`)}</div>
      ${areas().length ? html`<div class="chips hs row1">${[{ id: null, title: 'Sin área' }, ...areas()].map(a => html`<button key=${a.id} class=${'chip' + ((v.area || null) === a.id ? ' on' : '')} onClick=${() => up({ area: a.id })}>${a.id ? html`<span class="emo">${em1(icoOf(a, true))}</span>` : ''}${a.title}</button>`)}</div>` : ''}
      <div class="ed-bar"><button class="dest" onClick=${() => pickDue(v.due, d => up({ due: d }))}><${Ic} n="flag" s=${16} w=${2} /><span>${v.due ? cap(para(v.due, false)) : 'Fecha límite'}</span></button><s></s><button class="ok" disabled=${!v.title.trim()} onClick=${save}>${p ? 'Guardar' : 'Crear'}</button></div>`;
  } }, '#p-title');
}
function editArea(a) {
  openCard({ title: a ? 'Editar área' : 'Nueva área', body: ({ c }) => { const [v, set] = useState(a ? { ...a } : { title: '', emoji: '' }), em = icoOf(v, true); const save = () => { const t = $('#a-title').value.replace(/\n/g, ' ').trim(); closeCard(); if (t) tx(a ? null : 'Área creada', put => put('areas', a ? a.id : uid(), { title: t, emoji: autoIco(v) ? '' : v.emoji, own: !!v.own, ...(a ? {} : { ord: Date.now() }) })); }; c.leave = save;
    return html`<div class="q-top"><button class="ed-emo" aria-label="Elegir icono" onClick=${() => pickEmoji(e => set(o => ({ ...o, emoji: e, own: true })), false, v.title, em)}>${em1(em)}</button><textarea id="a-title" rows="1" placeholder="Nombre del área" aria-label="Nombre del área" enterkeyhint="done" ref=${once(v.title)} onInput=${e => { const t = e.target.value.replace(/\n/g, ' '); set(o => ({ ...o, title: t })); }} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') closeCard(); }}></textarea></div><p class="hint">Un área agrupa proyectos y tareas que no terminan nunca: trabajo, casa, salud.</p><div class="ed-bar"><s></s><button class="ok" disabled=${!v.title.trim()} onClick=${save}>${a ? 'Guardar' : 'Crear'}</button></div>`; } }, '#a-title');
}
function ask(title, val, done) { openCard({ title, body: ({ c }) => { const save = () => { const v = $('#ask').value.trim(); closeCard(); if (v && v !== val) done(v); }; c.leave = save; return html`<p class="hint t">${title}</p><div class="q-top"><textarea id="ask" rows="1" aria-label=${title} autocapitalize="none" enterkeyhint="done" ref=${once(val)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') closeCard(); }}></textarea></div><div class="ed-bar"><s></s><button class="ok" onClick=${save}>Guardar</button></div>`; } }, '#ask'); }
// Selector de color con el diseño de Arc UI (uiarc.dev, © 2026 Elia Kuratli, licencia MIT): saturación y brillo, tono y código
const hex2hsv = x => { const n = parseInt(x.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, M = Math.max(r, g, b), d = M - Math.min(r, g, b); return { h: !d ? 0 : 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4), s: M ? d / M : 0, v: M }; };
const hsv2hex = ({ h, s, v }) => '#' + [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
function ColorPad({ value, onPick }) {
  const [c, set] = useState(() => hex2hsv(value)), [txt, setTxt] = useState(null), hex = hsv2hex(c), up = p => { const n = { ...c, ...p }; set(n); setTxt(null); onPick(hsv2hex(n)); };
  const pad = f => { const move = e => { const b = e.currentTarget.getBoundingClientRect(); f(clamp((e.clientX - b.left) / b.width, 0, 1), clamp((e.clientY - b.top) / b.height, 0, 1)); }; return { onPointerDown: e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.dataset.active = ''; document.activeElement && document.activeElement.blur(); move(e); }, onPointerMove: e => 'active' in e.currentTarget.dataset && move(e), onPointerUp: e => { delete e.currentTarget.dataset.active; }, onPointerCancel: e => { delete e.currentTarget.dataset.active; } }; };
  const keys = (x, y) => e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { e.preventDefault(); x(d[0], d[1] || 0); } };
  return html`<div class="cp" style=${`--hue:hsl(${c.h} 100% 50%);--now:${hex}`}>
    <div class="cp-a" ...${pad((x, y) => up({ s: x, v: 1 - y }))}><i role="slider" tabindex="0" aria-label="Saturación y brillo" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(c.s * 100)} aria-valuetext=${`Saturación ${Math.round(c.s * 100)} %, brillo ${Math.round(c.v * 100)} %`} onKeyDown=${keys((x, y) => up({ s: clamp(c.s + x * .02, 0, 1), v: clamp(c.v + y * .02, 0, 1) }))} style=${`left:${c.s * 100}%;top:${(1 - c.v) * 100}%`}></i></div>
    <div class="cp-h" ...${pad(x => up({ h: x * 360 % 360 }))}><i role="slider" tabindex="0" aria-label="Tono" aria-valuemin="0" aria-valuemax="360" aria-valuenow=${Math.round(c.h)} onKeyDown=${keys(x => up({ h: (c.h + x * 3 + 360) % 360 }))} style=${`left:${c.h / 3.6}%`}></i></div>
    <label class="cp-f"><b></b><span>Hex</span><input aria-label="Código del color" value=${txt ?? hex.toUpperCase()} maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="characters" enterkeyhint="done" onInput=${e => { const t = e.target.value; setTxt(t); const m = /^#?([\da-f]{6})$/i.exec(t.trim()); if (m) { set(hex2hsv('#' + m[1])); onPick('#' + m[1].toLowerCase()); } }} onBlur=${() => setTxt(null)} onKeyDown=${e => e.key === 'Enter' && e.target.blur()} /></label></div>`;
}
const pickColor = (cur, done) => openSheet({ pop: 1, title: 'Color', body: ({ s, close }) => html`<${PopHead} title=${s.title} close=${close} ok />
  <div class="pop-b"><${ColorPad} value=${cur} onPick=${done} /></div>` });
const anyEmoji = (cur, done) => openSheet({ title: 'Emoji', tall: true, body: ({ close }) => html`<div class="pk"><${Emojis} pick=${e => { tick(); close(); done(e); }} cur=${cur} title="" /></div>` });
function editProfile() {
  // seis columnas: once emojis y un botón para todos los demás; debajo, un color por columna y el último, a medida
  const A = '🙂 😎 🤓 🧑‍💻 👷 🚊 🏋️ 📷 🦊 🐼 🐙'.split(' '), C = ['#ffe45c', '#d8f3dc', '#cfd5fb', '#fde2d3', '#fbd9e6'];
  openCard({ title: 'Tu perfil', body: ({ c }) => { const [v, set] = useState({ avatar: S.settings.avatar, avatarBg: S.settings.avatarBg }), up = p => set(o => ({ ...o, ...p })), save = () => { const name = $('#me').value.trim(); closeCard(); setPref({ name, ...v }); }, own = !C.includes(v.avatarBg), far = !A.includes(v.avatar); c.leave = save;
    return html`<div class="pf"><span class="ava" style=${`background:${v.avatarBg}`}>${v.avatar}</span><textarea id="me" rows="1" placeholder="Tu nombre" aria-label="Tu nombre" enterkeyhint="done" ref=${once(S.settings.name)} onInput=${e => fit(e.target)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}></textarea>
      ${A.map(e => html`<button key=${e} class=${'pf-e' + (v.avatar === e ? ' on' : '')} aria-label=${e} aria-pressed=${v.avatar === e} onClick=${() => { tick(); up({ avatar: e }); }}>${e}</button>`)}<button class=${'pf-e more' + (far ? ' on' : '')} aria-label="Elegir cualquier emoji" onClick=${() => anyEmoji(v.avatar, e => up({ avatar: e }))}><${Ic} n="smile-plus" s=${23} w=${1.8} /></button>
      ${C.map((x, i) => html`<button key=${x} class=${'pf-c' + (v.avatarBg === x ? ' on' : '')} aria-label=${'Color ' + (i + 1)} aria-pressed=${v.avatarBg === x} style=${`--c:${x}`} onClick=${() => { tick(); up({ avatarBg: x }); }}><i></i></button>`)}<button class=${'pf-c any' + (own ? ' on' : '')} aria-label="Elegir otro color" style=${own ? `--c:${v.avatarBg}` : ''} onClick=${() => pickColor(v.avatarBg, x => up({ avatarBg: x }))}><i></i></button>
      <button class="ok" onClick=${save}>Guardar</button></div>`; } }, '#me');
}

/* ───────── Barra inferior y raíz ───────── */
const NAV = [['hoy', 'Hoy', 'M12 2.700c.6 0 1.200.2 1.700.6l6 4.700c.7.5 1.100 1.300 1.100 2.200v7.300a3.500 3.500 0 0 1-3.500 3.500H6.700a3.500 3.500 0 0 1-3.500-3.500v-7.300c0-.9.4-1.700 1.100-2.200l6-4.700c.5-.4 1.100-.6 1.700-.6zM9 15.200a1 1 0 0 0 0 2h6a1 1 0 0 0 0-2z'], ['proyectos', 'Proyectos', 'M5.500 3h4a2.500 2.500 0 0 1 2.500 2.500v13A2.500 2.500 0 0 1 9.500 21h-4A2.500 2.500 0 0 1 3 18.500v-13A2.500 2.500 0 0 1 5.500 3zM16 3h2.500A2.500 2.500 0 0 1 21 5.500V8a2.500 2.500 0 0 1-2.500 2.500H16A2.500 2.500 0 0 1 13.500 8V5.500A2.500 2.500 0 0 1 16 3zM16 12h2.500a2.500 2.500 0 0 1 2.500 2.500v4a2.500 2.500 0 0 1-2.500 2.500H16a2.500 2.500 0 0 1-2.500-2.500v-4A2.500 2.500 0 0 1 16 12z'], ['ajustes', 'Ajustes', 'M10.17 4.62L10.39 1.83L13.61 1.83L13.83 4.62L15.92 5.49L18.05 3.67L20.33 5.95L18.51 8.08L19.38 10.17L22.17 10.39L22.17 13.61L19.38 13.83L18.51 15.92L20.33 18.05L18.05 20.33L15.92 18.51L13.83 19.38L13.61 22.17L10.39 22.17L10.17 19.38L8.08 18.51L5.95 20.33L3.67 18.05L5.49 15.92L4.62 13.83L1.83 13.61L1.83 10.39L4.62 10.17L5.49 8.08L3.67 5.95L5.95 3.67L8.08 5.49zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z']];
function pickTab(v) {
  if (UI.find) closeFind();
  if (UI.open) closeTask(false);
  if (UI.stack.length) { const n = UI.stack.length; if (v === UI.tab) { UI.stack.splice(0, n - 1); commit({ anim: false }); return back(); } UI.stack = []; $$('.page').forEach(p => { p.style.transform = p.style.filter = ''; }); }
  if (v === 'hoy') homeWeek(today());
  if (v === UI.tab) { const sc = $(`[data-page="${v}"] .scroll`); sc.scrollTo({ top: 0, behavior: RM.matches ? 'instant' : 'smooth' }); if (v === 'hoy' && UI.day !== today()) setDay(today()); return; }
  UI.tab = v; commit({ anim: false }); const pg = $(`[data-page="${v}"] .wrap`); pg && anim(pg, { opacity: [0, 1], transform: ['translateY(8px)', 'none'] }, { duration: 260 });
}
const PAGES = { project: Project, area: Area, search: Search, progress: Progress, gestures: Gestures, backup: Backup, tags: Tags };
// una pestaña oculta no se vuelve a pintar hasta que se muestra: cada toque responde antes
const shown = {}, tabView = (id, C) => { const on = UI.tab === id, k = shown[id]; return !on && k && !k.on ? k.v : (shown[id] = { on, v: html`<${C} key=${id} />` }).v; };
function App() {
  const up = UI.open || UI.sel;
  const over = UI.sheets.length || UI.card || UI.menu ? true : null;
  return html`<div class="pages" inert=${over}>${tabView('hoy', Hoy)}${tabView('proyectos', Proyectos)}${tabView('ajustes', Ajustes)}${UI.stack.map(s => { const C = PAGES[s.type]; return C ? html`<${C} key=${s.key} k=${s.key} id=${s.id} />` : html`<${ListPage} key=${s.key} k=${s.key} type=${s.type} />`; })}</div>
    <nav class=${'nav' + (up ? ' away' : '')} inert=${up || over ? true : null}><${Seg} cls="tabs" label="Secciones" value=${UI.tab} onPick=${pickTab} items=${NAV.map(([id, label, d]) => ({ id, label, svg: id === 'ajustes' ? html`<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>` : html`<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d=${d} /></svg>` }))} /><button class=${'fab' + (UI.menu && UI.menu.fab ? ' x' : '')} aria-label="Añadir" onClick=${e => fabTap(e.currentTarget)}><${Ic} n="plus" s=${27} w=${1.9} /></button></nav>
    ${UI.sel ? html`<${SelBar} />` : ''}
    ${UI.card ? html`<${TCard} key=${UI.card.id} c=${UI.card} />` : ''}
    ${UI.sheets.map(s => html`<${Sheet} key=${s.id} s=${s} />`)}
    ${UI.menu ? html`<${Menu} key=${UI.menu.id} />` : ''}
    ${SY.st.login ? html`<${Login} />` : ''}
    <${Toast} />`;
}

addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName);
  if (e.key === 'Escape') { if (UI.menu) closeMenu(); else if (UI.sheets.length) closeSheet(UI.sheets[UI.sheets.length - 1]); else if (UI.card) closeCard(); else if (UI.sel) endSel(); else if (UI.open) closeTask(); else if (UI.stack.length) back(); else if (UI.find) closeFind(); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || UI.sheets.length || UI.card || UI.menu) return;
  if (e.key === 'n') { e.preventDefault(); openQuick({}); } if (e.key === '/' || e.key === 'f') { e.preventDefault(); openSearch(); } if (e.key === 't') { UI.stack = []; UI.tab = 'hoy'; setDay(today()); commit({ anim: false }); }
});
// al pasar la medianoche, Hoy sigue siendo hoy
let lastT = today();
const roll = () => { const t = today(); if (t !== lastT) { if (UI.day === lastT) UI.day = t; lastT = t; whenIdle(() => commit({ anim: false })); } };
setInterval(roll, 30000);
let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; whenIdle(() => commit({ anim: false })); } }); document.addEventListener('visibilitychange', () => { if (!document.hidden) roll(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => commit({ anim: false })); new MutationObserver(() => booted && commit({ anim: false })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

function start(d) {
  try { UI.folded = JSON.parse(localStorage.getItem('trazo:folded') || '{}'); } catch (e) { }
  if (d && d.tab) Object.assign(UI, { tab: d.tab, day: d.day >= today() ? d.day : today(), seg: d.seg, stack: (d.stack || []) });
  loadLocal(); applyMode(); commit(); booted = true; connect();
  if (d && d.text) { openQuick(d.preset || {}); UI.card.text = d.text; const i = $('#q-title'); i.value = d.text; i.dispatchEvent(new Event('input', { bubbles: true })); }
}
// el botón + del widget abre la app con la tarjeta de nueva tarea
const neu = new URLSearchParams(location.search).has('nueva'); if (neu) history.replaceState(null, '', location.pathname);
start({}); if (neu) openQuick({}); AV.start();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const sw = navigator.serviceWorker, t0 = performance.now(); let had = !!sw.controller, due = false;
  sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => document.hidden || r.update().catch(() => { }))).catch(() => { });
  // versión nueva ya descargada: se aplica al abrir o al dejar la app, nunca a mitad de algo
  const calm = () => !UI.card && !UI.open && !UI.sheets.length && !UI.menu && !UI.sel && !UI.find && !G.busy && !SY.st.login;
  sw.addEventListener('controllerchange', () => { if (!had) { had = true; return; } due = true; if (performance.now() - t0 < 6000 && calm()) location.reload(); });
  document.addEventListener('visibilitychange', () => { if (due && document.hidden && calm()) location.reload(); });
}

window.visualViewport && visualViewport.addEventListener('resize', () => booted && center());
