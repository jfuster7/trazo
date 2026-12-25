// Trazo · datos: fechas, repetición, lenguaje natural, almacén y sincronización
'use strict';

/* ───────── Fechas (siempre locales, en formato AAAA-MM-DD) ───────── */
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n, dom) => {
  const d = D(s), want = dom || d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(want, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
};
const diffDays = (a, b) => Math.round((D(a) - D(b)) / 864e5);
const WD = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const WDs = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const weekStart = s => { const d = D(s); return addDays(s, -((d.getDay() - S.settings.weekStart + 7) % 7)); };
const weekdayOrder = () => [0, 1, 2, 3, 4, 5, 6].map(i => (i + S.settings.weekStart) % 7);

function relDay(s, long) {
  const n = diffDays(s, today()), d = D(s);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  if (n > 1 && n < 7) return long ? cap(WD[d.getDay()]) : WDs[d.getDay()] + ' ' + d.getDate();
  const y = d.getFullYear() !== new Date().getFullYear() && !(n > 0 && n < 300) ? ' ' + d.getFullYear() : ''; // en los próximos meses el año sobra
  return `${d.getDate()} ${long ? 'de ' + MO[d.getMonth()] : MO[d.getMonth()].slice(0, 3)}${y}`;
}
// «para hoy», «para el sábado», «para el 2 de enero»
const para = (s, long = true) => { const r = relDay(s, long).toLowerCase(); return 'para ' + (/^(hoy|mañana|ayer)$/.test(r) ? r : 'el ' + r); };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/* ───────── Repetición ───────── */
// rep = {every, unit: day|week|month|year, days?: [0-6], dom?: día del mes, after?: desde que se completa}
function nextDate(rep, from) {
  const n = Math.max(1, rep.every || 1);
  if (rep.unit === 'day') return addDays(from, n);
  if (rep.unit === 'week') {
    const days = rep.days && rep.days.length ? rep.days : [D(from).getDay()];
    const base = weekStart(from);
    for (let i = 1; i <= 7 * n + 7; i++) {
      const c = addDays(from, i);
      if (days.includes(D(c).getDay()) && Math.round(diffDays(weekStart(c), base) / 7) % n === 0) return c;
    }
    return addDays(from, 7 * n);
  }
  return addMonths(from, rep.unit === 'month' ? n : 12 * n, rep.dom);
}
function occursOn(t, day) {
  if (!t.repeat || !t.when || t.repeat.after || day <= t.when) return false;
  let d = t.when < today() ? today() : t.when;
  if (t.when < today() && d === day) return false;
  for (let i = 0; i < 400 && d < day; i++) d = nextDate(t.repeat, d);
  return d === day;
}
function repLabel(r) {
  if (!r) return 'No se repite';
  const n = r.every || 1, U = { day: ['día', 'días'], week: ['semana', 'semanas'], month: ['mes', 'meses'], year: ['año', 'años'] }[r.unit];
  if (r.unit === 'week' && r.days && r.days.length) {
    const d = weekdayOrder().filter(x => r.days.includes(x));
    if (n === 1 && d.join() === weekdayOrder().filter(x => x && x < 6).join()) return 'De lunes a viernes';
    const names = d.length === 1 ? WD[d[0]] : d.map(x => WDs[x].toLowerCase()).join(', ');
    return n === 1 ? `Cada ${names}` : `Cada ${n} semanas, ${names}`;
  }
  const s = n === 1 ? `Cada ${U[0]}` : `Cada ${n} ${U[1]}`; return r.unit === 'month' && r.dom ? s + (r.dom > 30 ? ', el último día' : ', el ' + r.dom) : s;
}

/* ───────── Momentos del día ───────── */
const SLOTS = [
  { id: '', label: 'Durante el día', short: 'Todo el día', icon: 'sun' },
  { id: 'am', label: 'Por la mañana', short: 'Mañana', icon: 'sunrise' },
  { id: 'pm', label: 'Por la tarde', short: 'Tarde', icon: 'sunset' },
  { id: 'eve', label: 'Por la noche', short: 'Noche', icon: 'moon' },
];
const slotOf = time => { const h = +time.slice(0, 2); return h < 13 ? 'am' : h < 20 ? 'pm' : 'eve'; };

/* ───────── Lenguaje natural ───────── */
const _B = '(?<![\\p{L}\\d])', _E = '(?![\\p{L}\\d])';
const rx = s => new RegExp(_B + '(?:' + s + ')' + _E, 'iu');
const WDrx = 'lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo';
const wdIdx = s => WD.findIndex(w => plain(w) === plain(s));
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const NUM = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
const num = s => NUM[plain(s)] || +s;
const nextWd = (wd, from = today(), incl) => { let i = incl ? 0 : 1; while (D(addDays(from, i)).getDay() !== wd) i++; return addDays(from, i); };
const DATErx = `pasado mañana|mañana|hoy|(?:el |este |pr[oó]ximo |el pr[oó]ximo )?(?:${WDrx})(?: que viene)?|après-demain|demain|aujourd['’]hui|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)?|dans \\d+ (?:jours?|semaines?|mois)|(?:dentro de|en) (?:\\d+|una?|dos|tres|cuatro|cinco|seis) (?:d[ií]as?|semanas?|mes(?:es)?)|(?:el )?\\d{1,2}[/]\\d{1,2}(?:[/]\\d{2,4})?|(?:el )?\\d{1,2} (?:de )?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sept?|oct|nov|dic)|(?:el |este )?fin de semana|(?:el |este )?finde|la semana que viene|la pr[oó]xima semana|el mes que viene`;
function readDate(raw) {
  const s = plain(raw).trim(), t = today(); let m;
  if (s === 'pasado manana') return addDays(t, 2);
  if (s === 'manana') return addDays(t, 1);
  if (s === 'hoy' || /^aujourd/.test(s)) return t;
  if (s === 'demain') return addDays(t, 1); if (s === 'apres-demain') return addDays(t, 2);
  if ((m = s.match(/^dans (\d+) (j|s|m)/))) return m[2] === 'm' ? addMonths(t, +m[1]) : addDays(t, m[1] * (m[2] === 's' ? 7 : 1));
  if ((m = s.match(/^(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)/))) return nextWd(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'].indexOf(m[1]));
  if (/fin/.test(s)) return nextWd(6, t, true);
  if (/semana que|proxima semana/.test(s)) return nextWd(1);
  if (s === 'el mes que viene') return addMonths(t, 1, 1);
  if ((m = s.match(/^(?:dentro de|en) (\S+) (d|s|m)/))) { const n = num(m[1]); return m[2] === 'd' ? addDays(t, n) : m[2] === 's' ? addDays(t, 7 * n) : addMonths(t, n); }
  if ((m = s.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/))) return mkDate(+m[1], +m[2], m[3] && (+m[3] < 100 ? 2000 + +m[3] : +m[3]));
  if ((m = s.match(/(\d{1,2}) (?:de )?([a-z]{3})/))) return mkDate(+m[1], MO.findIndex(x => x.startsWith(m[2])) + 1);
  if ((m = s.match(new RegExp(plain(WDrx.replace(/\[.*?\]/g, c => c[1])))))) return nextWd(wdIdx(m[0]));
  return null;
}
function mkDate(d, m, y) {
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const yy = y || new Date().getFullYear(), mk = Y => `${Y}-${pad(m)}-${pad(d)}`;
  const s = mk(yy);
  if (iso(D(s)) !== s) return null;
  return !y && s < today() ? mk(yy + 1) : s;
}
// Lee «Llamar a Ana el viernes a las 10 #casa» y devuelve {title, patch, tokens}
function parseText(text, ignored = []) {
  let rest = text; const patch = {}, tokens = [];
  const eat = (re, fn) => {
    const m = rest.match(re); if (!m) return;
    if (ignored.includes(plain(m[0]).trim())) return;
    const label = fn(m); if (!label) return;
    tokens.push({ kind: label[0], label: label[1], raw: plain(m[0]).trim() });
    rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length);
  };
  const setRep = (r, when) => { patch.repeat = r; if (when) patch.when = when; return ['repeat', repLabel(r)]; };
  eat(/(?<=^|\s)#([\p{L}\d_-]+)/u, m => { patch.tags = [...(patch.tags || []), m[1]]; return ['tag', m[1]]; });
  eat(/(?<=^|\s)#([\p{L}\d_-]+)/u, m => { patch.tags = [...(patch.tags || []), m[1]]; return ['tag', m[1]]; });
  eat(/(?<=^|\s)@([\p{L}\d_-]{2,})/u, m => {
    const q = plain(m[1]), hit = a => a.find(p => plain(p.title).replace(/\s+/g, '').startsWith(q));
    const p = hit(openProjects()); if (p) { patch.project = p.id; return ['project', p.title]; }
    const a = hit(areas()); if (a) { patch.area = a.id; return ['project', a.title]; }
  });
  // Repetir. De lo más concreto a lo más corto; sólo cuenta una regla, y lo que se ha descartado no vuelve a leerse a trozos
  const off = [], rep = (re, fn) => {
    if (patch.repeat) return; const m = rest.match(re); if (!m) return; const a = m.index, b = a + m[0].length;
    if (ignored.includes(plain(m[0]).trim())) { off.push([a, b]); return; } if (!off.some(([x, y]) => a < y && b > x)) eat(re, fn);
  };
  const N = '(\\d{1,2}|dos|tres|cuatro|cinco|seis)', EL = '(?:,? (?:y |e )?(?:(?:cada|todos los|los|el|en el|en los) )?(?:d[ií]as? )?|,? )', MES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre';
  const monthly = (n, dom) => { if (dom < 1 || dom > 31) return; const T = today(), d = addMonths(T, 0, dom); return setRep({ every: n, unit: 'month', dom }, d < T ? addMonths(T, 1, dom) : d); };
  const weekly = (n, s) => { const days = [...new Set(plain(s).match(/lunes|martes|miercoles|jueves|viernes|sabado|domingo/g).map(wdIdx))], T = today(), r = { every: n, unit: 'week', days }; return setRep(r, days.includes(D(T).getDay()) ? T : nextDate({ ...r, every: 1 }, T)); };
  const ADV = { mensualmente: 1, bimestralmente: 2, trimestralmente: 3, semestralmente: 6 }, WL = `(?:${WDrx})s?(?:(?:, ?| y | e |, y )(?:los |el )?(?:${WDrx})s?)*`, UN = '(?! ?(?:d[ií]as?|semanas?|mes(?:es)?|a[ñn]os?|h|horas?|min|minutos?|veces|de (?!cada|todos)|[:/.]\\d))';
  const MON = `(mensualmente|bimestralmente|trimestralmente|semestralmente|cada mes|todos los meses|una vez al mes|cada ${N} meses)`, mon = s => ADV[plain(s)] || (/^cada (\S+) meses/i.test(s) ? num(s.split(' ')[1]) : 1);
  rep(rx(`${MON},? (?:el )?[uú]ltimo d[ií]a|(?:el )?[uú]ltimo d[ií]a (?:de cada|del) mes|cada fin de mes|a fin(?:al(?:es)?)? de(?: cada)? mes`), m => monthly(m[1] ? mon(m[1]) : 1, 31));
  rep(rx(`${MON}${EL}(\\d{1,2})${UN}(?: (?:de cada|del) mes)?`), m => monthly(mon(m[1]), +m[3]));
  rep(rx(`(?:(?:cada|todos los|los|el) )?(?:d[ií]as? )?(\\d{1,2}),? (?:de cada mes|de todos los meses|de mes|cada mes|todos los meses|mensualmente)`), m => monthly(1, +m[1]));
  rep(rx(`(?:cada|todos los) (?:d[ií]as? )?(\\d{1,2})${UN}`), m => monthly(1, +m[1]));
  rep(rx('(?:el )?primer d[ií]a de(?:l| cada) mes|cada principio de mes'), () => monthly(1, 1));
  rep(rx(`cada (\\d{1,2}) de (${MES})`), m => setRep({ every: 1, unit: 'year' }, mkDate(+m[1], MO.indexOf(plain(m[2])) + 1)));
  rep(rx('(?:cada|todos los) d[ií]as?|a diario|diariamente'), () => setRep({ every: 1, unit: 'day' }));
  rep(rx('entre semana|de lunes a viernes|(?:cada|todos los) d[ií]as? laborables?'), () => setRep({ every: 1, unit: 'week', days: [1, 2, 3, 4, 5] }));
  rep(rx('(?:cada|todos los) fin(?:es)? de semana|los fines de semana'), () => weekly(1, 'sabado domingo'));
  rep(rx(`(?:cada ${N} semanas|(quincenalmente)|semanalmente|cada semana|todas las semanas),? (?:(?:cada|los|el|todos los) )?(${WL})`), m => weekly(m[1] ? num(m[1]) : m[2] ? 2 : 1, m[3]));
  rep(rx(`(?:cada|todos los|los) (${WL})`), m => weekly(1, m[1]));
  rep(rx(`cada ${N} (d[ií]as|semanas|meses|a[ñn]os)`), m => setRep({ every: num(m[1]), unit: { d: 'day', s: 'week', m: 'month', a: 'year' }[plain(m[2])[0]] }));
  rep(rx('cada (semana|mes|a[ñn]o)|(?:todas las (semana)s|todos los (mes|a[ñn]o)(?:e?s))'), m => setRep({ every: 1, unit: { s: 'week', m: 'month', a: 'year' }[(m[1] || m[2] || m[3])[0].toLowerCase()] }));
  rep(rx('semanalmente|quincenalmente|mensualmente|bimestralmente|trimestralmente|semestralmente|anualmente'), m => { const w = plain(m[0]); return setRep(ADV[w] ? { every: ADV[w], unit: 'month' } : w[0] === 'a' ? { every: 1, unit: 'year' } : { every: w[0] === 'q' ? 2 : 1, unit: 'week' }); });
  eat(rx(`(?:antes del?|para|l[ií]mite)(?: el)? (${DATErx})`), m => { const d = readDate(m[1]); if (d) { patch.due = d; return ['due', 'Límite ' + relDay(d).toLowerCase()]; } });
  const nthDay = n => { if (n < 1 || n > 31) return; const T = today(), d = addMonths(T, 0, n); return d < T ? addMonths(T, 1, n) : d; }, setDue = d => { if (d) { patch.due = d; return ['due', 'Límite ' + relDay(d).toLowerCase()]; } };
  if (!patch.due) eat(new RegExp(`(?<=^|\\s)!(${DATErx})(?![\\p{L}\\d])`, 'iu'), m => setDue(readDate(m[1])));
  if (!patch.due) eat(rx(`(?:antes del|para el|l[ií]mite(?: el)?)(?: d[ií]a)? (\\d{1,2})${UN}`), m => setDue(nthDay(+m[1])));
  let late = false;
  const setTime = (h, mi, part) => {
    h = +h; mi = +(mi || 0); if (h > 23 || mi > 59) return;
    if (/noche/i.test(part || '')) { if (h === 12) h = 0; else if (h > 5 && h < 12) h += 12; if (h < 6) late = true; } // «la una de la noche» ya es el día siguiente
    else if (part && h < 12 && /tarde|pm|mediod/i.test(part)) h += 12; else if (h === 12 && /^ ?am/i.test(part || '')) h = 0;
    patch.time = pad(h) + ':' + pad(mi); patch.slot = slotOf(patch.time); return ['time', patch.time];
  };
  // «a las 5» es por la tarde salvo que la frase diga otra cosa; «2 h» es una duración, no una hora
  const FR = { media: 30, cuarto: 15, diez: 10, cinco: 5, veinte: 20, veinticinco: 25 }, says = w => rx(`(?:esta|por la|en la|de la) ${w}`).test(rest);
  const night = () => says('noche') || /(?<!\p{L})ce soir/iu.test(rest) ? 'noche' : says('tarde') ? 'tarde' : '', half = (h, part) => part || night() || ( /^[1-6]$/.test(h) && !says('(?:mañana|madrugada)') && !/(?<!\p{L})(?:despert|levant|madrug|amanec|r[eé]veil)/iu.test(rest) ? 'pm' : '');
  eat(rx('a las? (\\d{1,2})(?:[:.h](\\d{2})| (y|menos) (media|cuarto|diez|cinco|veinticinco|veinte))?(?: ?h)?( ?(?:am|pm)| de la (?:mañana|tarde|noche|madrugada)| del mediod[ií]a)?'), m => {
    const k = m[4] ? FR[m[4].toLowerCase()] : 0, less = /menos/i.test(m[3] || ''); return less ? setTime(+m[1] === 1 ? 12 : m[1] - 1, 60 - k, half(m[1], m[5])) : setTime(m[1], m[2] || k, half(m[1], m[5]));
  });
  if (!patch.time) eat(rx('(?:à )?(?<!\\d ?(?:[-–]|a|à) ?)(\\d{1,2}):(\\d{2})(?! ?(?:[-–]|a|à) ?\\d)'), m => setTime(m[1], m[2], night()));
  if (!patch.time) eat(rx('((?<!\\d ?h\\d{0,2} )à )?(?<![-–] ?|\\d ?h\\d{0,2} (?:a|à) )(\\d{1,2}) ?h(\\d{2})?(?! ?(?:[-–]|a|à) ?\\d)'), m => m[1] || +m[2] >= (m[3] ? 7 : 13) ? setTime(m[2], m[3], night()) : null); // «8h» suelto es una duración; «à 8h» y «8h30», una hora
  const SL = { m: 'am', t: 'pm', n: 'eve' };
  eat(rx('(?:por|en) la (mañana|tarde|noche)'), m => { patch.slot = patch.slot || SL[m[1][0].toLowerCase()]; return ['slot', cap(m[0])]; });
  eat(rx('esta (mañana|tarde|noche)'), m => { patch.slot = patch.slot || SL[m[1][0].toLowerCase()]; patch.when = today(); return ['slot', cap(m[0])]; });
  if (!patch.slot || /(?<!\p{L})ce soir/iu.test(rest)) eat(rx('ce soir'), () => { patch.slot = patch.slot || 'eve'; patch.when = today(); return ['slot', 'Esta noche']; });
  // «el lunes 28», «lunes 28 de diciembre»: el número manda si cae en ese día
  if (!patch.when) eat(rx(`(?:el |este )?(${WDrx}),? (\\d{1,2})(?: de (${MES}))?${UN}`), m => { const d = m[3] ? mkDate(+m[2], MO.indexOf(plain(m[3])) + 1) : nthDay(+m[2]); if (d && (m[3] || D(d).getDay() === wdIdx(m[1]))) { patch.when = d; return ['when', relDay(d)]; } });
  eat(rx(DATErx), m => { const d = readDate(m[0]); if (d) { patch.when = d; return ['when', relDay(d)]; } });
  if (!patch.when) eat(rx(`el d[ií]a (\\d{1,2})${UN}|el (\\d{1,2})(?=\\s*$)`), m => { const d = nthDay(+(m[1] || m[2])); if (d) { patch.when = d; return ['when', relDay(d)]; } });
  if (!patch.when) eat(rx(`le (\\d{1,2}) (janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)|le (\\d{1,2})(?=\\s*$)`), m => { const d = m[2] ? mkDate(+m[1], ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'].indexOf(plain(m[2])) + 1) : nthDay(+m[3]); if (d) { patch.when = d; return ['when', relDay(d)]; } });
  if (!patch.when) eat(rx('alg[uú]n d[ií]a'), () => { patch.some = true; return ['when', 'Algún día']; });
  if (!patch.when && !patch.some && (patch.time || patch.slot || patch.repeat)) {
    patch.when = patch.repeat && patch.repeat.days && !patch.repeat.days.includes(D(today()).getDay()) ? nextDate(patch.repeat, today()) : today();
    patch._impliedWhen = true;
  }
  if (late && patch.when && !patch.repeat) { patch.when = addDays(patch.when, 1); delete patch._impliedWhen; }
  const title = rest.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
  return { title: title || text.trim(), patch, tokens };
}

/* ───────── Iconos sugeridos por el texto: primero los de un solo color ───────── */
// [palabras, emoji de antes, icono]
const EMO = [
  ['cocin|receta', '🍳', 'cooking-pot'], ['gasto|ticket|recibo', '💳', 'receipt'],
  ['gym|gimnasio|entren|pesas|muscula', '🏋️', 'barbell'], ['correr|running|footing', '🏃', 'person-simple-run'], ['despert|alarma|madrug|levantar', '⏰', 'alarm'], ['yoga|medita|estirar', '🧘', 'person-simple-tai-chi'],
  ['llamar|llamada|telefon', '📞', 'phone'], ['correo|email|e-mail|mail|responder', '✉️', 'envelope-simple'], ['reunion|meeting|seance|junta', '🗣️', 'users-three'], ['informe|rapport|redactar|memoria|escribir', '📝', 'note-pencil'],
  ['plano|planos|schema|esquema|diseñ|disen|ui', '📐', 'blueprint'], ['obra|chantier|montaje|instal', '🏗️', 'crane-tower'], ['tren|tram|cff|sbb|catenaria|linea de contacto', '🚊', 'train-regional'], ['factura|pagar|pago|impuesto|banco|dinero', '💳', 'credit-card'],
  ['compra|super|mercado|comprar', '🛒', 'shopping-cart-simple'], ['regalo|cumple', '🎁', 'gift'], ['navidad|arbol', '🎄', 'tree-evergreen'], ['cocin|receta|cena|cenar|comida|comer', '🍳', 'fork-knife'], ['cafe', '☕', 'coffee'], ['agua|beber', '💧', 'drop'],
  ['limpi|aspir|ordenar|fregar', '🧹', 'broom'], ['lavadora|ropa|planchar', '🧺', 'washing-machine'], ['basura|recicla', '♻️', 'recycle'], ['planta|regar|jardin', '🪴', 'potted-plant'], ['perro|pasear', '🐕', 'dog'], ['gato', '🐈', 'cat'],
  ['vuelo|avion|viaje|aeropuerto', '✈️', 'airplane-tilt'], ['maleta|equipaje', '🧳', 'suitcase-rolling'], ['hotel|reserva', '🏨', 'bed'], ['pasaporte|visado|documento|papeles', '🗂️', 'cardholder'], ['coche|garaje|itv|gasolina', '🚗', 'car'], ['bici', '🚲', 'bicycle'],
  ['medico|doctor|cita|dentista|hospital', '🩺', 'stethoscope'], ['medicina|pastilla|farmacia|vitamina', '💊', 'pill'], ['leer|libro|lectura', '📖', 'book-open'], ['estudi|examen|uned|curso|clase', '🎓', 'graduation-cap'], ['frances|idioma|vocabulario', '🗨️', 'translate'],
  ['foto|camara|fotografia|editar', '📷', 'camera'], ['musica|spotify|guitarra', '🎧', 'headphones'], ['pelicula|serie|cine', '🎬', 'film-slate'], ['dormir|acostar|siesta', '😴', 'moon'], ['movil|pantalla', '📵', 'device-mobile-slash'],
  ['codigo|app|web|programar|bug', '💻', 'code'], ['presentacion|slides|portfolio|portafolio', '🗃️', 'presentation-chart'], ['enviar|mandar|compartir|entregar', '📤', 'paper-plane-tilt'], ['revisar|comprobar|verificar', '🔎', 'magnifying-glass'], ['planificar|plan|organizar|agenda', '📓', 'notebook'],
  ['casa|piso|alquiler', '🏠', 'house'], ['llave', '🔑', 'key'], ['peluquer|pelo', '💈', 'scissors'], ['familia|madre|padre|abuel|suegra', '❤️', 'users-four'], ['fiesta|celebrar', '🎉', 'confetti'], ['idea', '💡', 'lightbulb'],
].map(([r, e, g]) => [new RegExp('(?<![a-z])(?:' + r + ')', 'i'), e, ':' + g]);
const ruleOf = title => { const p = plain(title || ''); return EMO.find(([r]) => r.test(p)); };
// si ninguna regla encaja, se busca cada palabra entre las de los iconos
const VAGUE = new Set('dia hora hoy manana semana datos tiempo sitio lugar bien nuevo nueva persona ver mirar punto lista tarea tareas marca caja base dia uno sin con para por aviso no mas'.split(' '));
const WORDS = new Map(); GLYPH_SETS.forEach(([, L]) => L.forEach(([n, k]) => plain(k).split(' ').forEach((w, i) => { if (w.length < 3 || VAGUE.has(w)) return; const o = WORDS.get(w); if (!o || i < o[1]) WORDS.set(w, [':' + n, i]); })));
const known = new Map();
function guessIcon(title) {
  if (!title) return ''; if (known.has(title)) return known.get(title);
  const h = ruleOf(title); let g = h ? h[2] : '';
  if (!g) { let best = 9; for (const w of plain(title).split(/[^a-z0-9ñ]+/)) for (const x of [w, w.replace(/s$/, ''), w.replace(/es$/, '')]) { const f = WORDS.get(x); if (f && f[1] < best) { g = f[0]; best = f[1]; break; } } }
  if (known.size > 800) known.clear(); known.set(title, g); return g;
}
const LEAD = /^(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;
const emojiOf = t => t.emoji === '-' ? '' : t.emoji || (S.settings.autoEmoji ? guessIcon(t.title) : '');
// proyectos y áreas: lo elegido a mano se respeta; lo que puso la app sola pasa a un solo color
const autoIco = o => !o.emoji || !o.own && (o.emoji === '📁' || o.emoji === '🗂️' || o.emoji === (ruleOf(o.title) || [])[1]);
const icoOf = (o, area) => autoIco(o) ? guessIcon(o.title) || (area || !('headings' in o) ? ':folder-open' : ':folder') : o.emoji;

/* ───────── Estado ───────── */
const DEFAULTS = { name: '', avatar: '🙂', avatarBg: '#ffe45c', mode: 'auto', weekStart: 1, autoEmoji: true, slots: true, cards: true, badge: true };
const S = { tasks: {}, projects: {}, areas: {}, settings: { ...DEFAULTS }, ready: false, sync: 'local' };
const KINDS = ['tasks', 'projects', 'areas'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const newTask = p => ({ id: uid(), title: '', notes: '', emoji: '', check: [], when: null, some: false, slot: '', time: null, due: null, repeat: null, project: null, heading: null, area: null, tags: [], ord: Date.now(), dord: Date.now(), created: Date.now(), done: null, trash: null, ...p });
const newProject = p => ({ id: uid(), title: '', notes: '', emoji: '', color: 0, area: null, due: null, when: null, some: false, headings: [], ord: Date.now(), created: Date.now(), done: null, trash: null, ...p });

/* ───────── Selectores ───────── */
const all = k => Object.values(S[k]);
const byOrd = (a, b) => a.ord - b.ord, byDay = (a, b) => (a.dord ?? a.ord) - (b.dord ?? b.ord);
const areas = () => all('areas').sort(byOrd);
const alive = t => { if (t.trash) return false; const p = t.project && S.projects[t.project]; return !p || !p.trash; };
const isOpen = t => { if (t.done && !UI.linger.has(t.id)) return false; if (!alive(t)) return false; const p = t.project && S.projects[t.project]; return !p || !p.done; };
// Mientras una tarea está abierta conserva su sitio en la lista aunque cambie de fecha o de proyecto; al cerrarla se coloca
const HOLD = ['when', 'some', 'due', 'slot', 'ord', 'dord', 'project', 'heading', 'area', 'time', 'repeat', 'rem'], hold = t => HOLD.reduce((o, k) => (o[k] = t[k] === undefined ? null : t[k], o), { id: t.id });
const held = t => UI.hold && UI.open === t.id && UI.hold.id === t.id ? { ...t, ...UI.hold } : t;
const openTasks = () => all('tasks').filter(isOpen).map(held);
const openProjects = () => all('projects').filter(p => !p.done && !p.trash).sort(byOrd);
const inInbox = t => !t.project && !t.area && !t.when && !t.some;
const isSome = t => t.some || (!t.when && t.project && S.projects[t.project] && S.projects[t.project].some);
const Q = {
  inbox: () => openTasks().filter(inInbox).sort(byOrd),
  day: d => {
    const T = today();
    return openTasks().filter(t => d === T ? (t.when && t.when <= T) || (t.due && t.due <= T && !(t.when > T)) : t.when === d || (t.due === d && (!t.when || t.when > d))).sort(byDay);
  },
  ghosts: d => d > today() ? all('tasks').filter(t => !t.done && alive(t) && occursOn(t, d)).sort(byDay) : [],
  doneOn: d => all('tasks').filter(t => t.done && alive(t) && iso(new Date(t.done)) === d).sort((a, b) => b.done - a.done),
  loose: () => openTasks().filter(t => !t.when && !isSome(t)).sort(byOrd),
  upcoming: () => openTasks().filter(t => (t.when && t.when > today()) || (!t.when && t.due && t.due > today())).sort((a, b) => (a.when || a.due).localeCompare(b.when || b.due) || byDay(a, b)),
  anytime: () => openTasks().filter(t => !inInbox(t) && !isSome(t) && (!t.when || t.when <= today())).sort(byOrd),
  someday: () => openTasks().filter(isSome).sort(byOrd),
  log: () => [...all('tasks').filter(t => t.done && alive(t)), ...all('projects').filter(p => p.done && !p.trash).map(p => ({ ...p, isProject: true }))].sort((a, b) => b.done - a.done),
  trash: () => [...all('tasks').filter(t => t.trash), ...all('projects').filter(p => p.trash).map(p => ({ ...p, isProject: true }))].sort((a, b) => b.trash - a.trash),
  project: id => all('tasks').map(held).filter(t => t.project === id && !t.trash),
  area: id => openTasks().filter(t => t.area === id && !t.project).sort(byOrd),
  tags: () => { const c = {}; (S.settings.tags || []).forEach(t => c[t] = 0); openTasks().forEach(t => (t.tags || []).forEach(g => c[g] = (c[g] || 0) + 1)); return Object.entries(c).sort((a, b) => a[0].localeCompare(b[0], 'es')); },
};
const progress = id => { const ts = Q.project(id); const d = ts.filter(t => t.done).length; return { total: ts.length, done: d, left: ts.length - d }; };

/* ───────── Guardado: en el dispositivo; account.js lo lleva a Notion ───────── */
// Notion devuelve los campos en otro orden: se compara el contenido, no el texto
const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
const LS = 'trazo:v1';
let tSave = 0;
const saveNow = () => { clearTimeout(tSave); if (!S.ready) return; try { localStorage.setItem(LS, JSON.stringify({ tasks: S.tasks, projects: S.projects, areas: S.areas, settings: S.settings })); } catch (e) { toast('No queda espacio en este dispositivo. Guarda una copia de seguridad.'); } };
function mirror() { clearTimeout(tSave); tSave = setTimeout(saveNow, 120); }
// si se cierra la app a mitad de un cambio, se guarda antes de salir
addEventListener('pagehide', saveNow); document.addEventListener('visibilitychange', () => document.hidden && saveNow());
// otra pestaña abierta con la app: se recoge lo que guardó
addEventListener('storage', e => { if (e.key === LS && e.newValue) whenIdle(() => { loadLocal(); applyMode(); commit(); }); });
function touch() { mirror(); SY.poke(); }
function loadLocal() {
  try {
    const j = JSON.parse(localStorage.getItem(LS) || 'null');
    if (j) { KINDS.forEach(k => S[k] = j[k] || {}); S.settings = { ...DEFAULTS, ...j.settings }; S.ready = true; }
  } catch (e) { }
}
async function connect() { S.ready = true; commit({ anim: false }); SY.init(); try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { } }

/* ───────── Cambios con deshacer ───────── */
function tx(label, fn, opt = {}) {
  const prev = new Map();
  const put = (k, id, patch) => {
    const key = k + '/' + id; if (!prev.has(key)) prev.set(key, { v: S[k][id] || null, f: new Set() });
    const p = prev.get(key); if (patch === null) p.f = null; else p.f && Object.keys(patch).forEach(x => p.f.add(x));
    if (patch === null) delete S[k][id]; else S[k][id] = { ...(S[k][id] || { id }), ...patch };
    touch(key);
  };
  fn(put);
  commit(opt); // primero se mueve la lista; el aviso se pinta después, sin tocarla
  // se devuelven sólo los campos que cambiaron: lo escrito mientras tanto se queda
  if (label) toast(label, () => {
    prev.forEach(({ v, f }, key) => { const [k, id] = key.split('/'), now = S[k][id]; if (!v) delete S[k][id]; else S[k][id] = f && now ? { ...now, ...Object.fromEntries([...f].map(x => [x, v[x]])) } : v; touch(key); }); commit();
  }, opt);
}
const setPref = p => { Object.assign(S.settings, p); touch('meta/settings'); applyMode(); commit({ anim: false }); };

// la siguiente vez de una tarea que se repite; el nombre lleva la fecha para que dos dispositivos creen la misma
function nextOf(t, T) {
  const from = t.repeat.after ? T : (t.when && t.when > T ? t.when : T), nx = nextDate(t.repeat, from);
  return newTask({ ...t, id: t.id.split('_')[0] + '_' + nx, when: nx, done: null, spawn: null, created: Date.now(), check: (t.check || []).map(x => ({ ...x, d: false })), due: t.due && t.when ? addDays(nx, diffDays(t.due, t.when)) : null });
}
function toggleDone(id) {
  const t = S.tasks[id]; if (!t) return;
  clearTimeout(UI.linger.get(id));
  if (t.done) {
    UI.linger.delete(id);
    tx(null, put => { if (t.spawn && S.tasks[t.spawn] && !S.tasks[t.spawn].done) put('tasks', t.spawn, null); put('tasks', id, { done: null, spawn: null }); });
    return;
  }
  tick();
  const patch = { done: Date.now() };
  const n0 = UI.toastN; // si entretanto ha salido otro aviso, ése es el que cuenta
  UI.linger.set(id, setTimeout(() => { UI.linger.delete(id); if (UI.toastN === n0 || !UI.toast || UI.toast.merge === 'done') setToast('Completada', () => undoDone(id), { merge: 'done', many: n => n + ' completadas' }); whenIdle(() => commit()); }, 1150));
  tx(null, put => {
    if (t.repeat) {
      const c = nextOf(t, today()); if (S.tasks[c.id]) c.id = uid();
      put('tasks', c.id, c); patch.spawn = c.id;
    }
    put('tasks', id, patch);
  });
}
function undoDone(id) { const t = S.tasks[id]; if (!t || !t.done) return; tx(null, put => { if (t.spawn && S.tasks[t.spawn] && !S.tasks[t.spawn].done) put('tasks', t.spawn, null); put('tasks', id, { done: null, spawn: null }); }); }
// completar varias de una vez, también las que se repiten, en un solo paso que se puede deshacer
function doneMany(ids) {
  const L = ids.filter(i => S.tasks[i] && !S.tasks[i].done); if (!L.length) return commit();
  tx(plural(L.length, 'completada', 'completadas'), put => L.forEach(i => { const t = S.tasks[i], p = { done: Date.now() }; if (t.repeat) { const c = nextOf(t, today()); if (S.tasks[c.id]) c.id = uid(); put('tasks', c.id, c); p.spawn = c.id; } put('tasks', i, p); }));
}
const placeOf = v => v.some ? 'algún día' : v.when ? relDay(v.when, true).toLowerCase() : 'sin fecha';
function setWhen(ids, v) {
  const label = v.some || !v.when ? (ids.length > 1 ? plural(ids.length, 'tarea', 'tareas') + ': ' : '') + cap(placeOf(v)) : cap(para(v.when));
  tx(ids.length === 1 && ids[0] === UI.open ? null : label, put => ids.forEach(id => { // con la tarea abierta, el cambio ya se ve en ella
    const t = S.tasks[id], p = { when: v.when || null, some: !!v.some };
    ['slot', 'time', 'repeat'].forEach(k => { if (k in v) p[k] = v[k]; });
    if ('rem' in v && (v.rem || 0) !== (t.rem || 0)) p.rem = v.rem;
    if (v.when !== t.when) p.dord = Date.now();
    if (p.time && p.when) p.dord = timedOrder({ ...t, ...p });
    put('tasks', id, p);
  }));
}
// coloca una tarea con hora en su sitio cronológico
function timedOrder(t) {
  const L = openTasks().filter(x => x.id !== t.id && x.when === t.when && x.slot === t.slot).sort(byDay), i = L.findIndex(x => x.time && x.time > t.time);
  if (i < 0) { const last = L.filter(x => x.time).pop(); if (!last) return L.length ? (L[0].dord ?? L[0].ord) - 1000 : Date.now(); return between(last, L[L.indexOf(last) + 1], 'dord'); }
  return between(L[i - 1], L[i], 'dord');
}
function between(a, b, f) { const x = a && (a[f] ?? a.ord), y = b && (b[f] ?? b.ord); return a && b ? (x + y) / 2 : a ? x + 1000 : b ? y - 1000 : Date.now(); }
function trashTasks(ids) { tx(ids.length > 1 ? plural(ids.length, 'tarea', 'tareas') + ' en la papelera' : 'En la papelera', put => ids.forEach(id => put('tasks', id, { trash: Date.now() })), { merge: 'trash', add: ids.length, many: n => n + ' tareas en la papelera' }); }
function duplicate(id) { const t = S.tasks[id]; tx('Tarea duplicada', put => { const c = { ...t, id: uid(), done: null, ord: t.ord + .001, dord: (t.dord ?? t.ord) + .001, created: Date.now() }; put('tasks', c.id, c); }); }
function dupProject(id) {
  const p = S.projects[id], np = { ...p, id: uid(), title: p.title + ' (copia)', done: null, ord: p.ord + .001, created: Date.now() };
  tx('Proyecto duplicado', put => { put('projects', np.id, np); Q.project(id).forEach(t => { const c = { ...t, id: uid(), project: np.id, done: null, created: Date.now() }; put('tasks', c.id, c); }); });
  return np.id;
}
// fuera de todo proyecto, una tarea con día no va a la Entrada: conserva su fecha
const noneOf = L => L.some(t => t && (t.when || t.some)) ? 'Sin proyecto' : 'Entrada';
function moveTasks(ids, v) {
  const p = v.project && S.projects[v.project], a = v.area && S.areas[v.area];
  tx(ids.length === 1 && ids[0] === UI.open ? null : p || a ? `${ids.length > 1 ? 'Movidas' : 'Movida'} a ${(p || a).title}` : noneOf(ids.map(i => S.tasks[i])) === 'Entrada' ? `${ids.length > 1 ? 'Movidas' : 'Movida'} a Entrada` : 'Sin proyecto', put => ids.forEach((id, i) => put('tasks', id, { project: v.project || null, heading: v.heading || null, area: v.area || null, ord: Date.now() + i })));
}

/* ───────── Guía de inicio (sólo cuando la persona la pide) ───────── */
function guideDocs() {
  const pid = 'guia-' + uid(), h1 = uid(), h2 = uid(), T = today(), t0 = Date.now(); let i = 0;
  const p = newProject({ id: pid, title: 'Conoce Trazo', emoji: ':hand-waving', color: 1, notes: 'Un recorrido corto por los gestos. Cuando termines, complétalo o tíralo a la papelera.', headings: [{ id: h1, title: 'Gestos' }, { id: h2, title: 'Organizar' }] });
  const mk = (title, emoji, x) => newTask({ title, emoji, project: pid, heading: h1, ord: t0 + ++i, dord: t0 + i, ...x });
  return { project: p, tasks: [
    mk('Toca el cuadro para completar', ':check-square', { when: T, slot: 'am' }),
    mk('Desliza a la derecha para completar', ':thumbs-up', { when: T, slot: 'am' }),
    mk('Desliza a la izquierda para programar', ':calendar-blank', { when: T, slot: 'pm', notes: 'Si sigues deslizando hasta el final, va a la papelera.' }),
    mk('Mantén pulsada y arrástrame a otro día', ':push-pin', { when: T, slot: 'pm', notes: 'Suéltala sobre un día de la semana, o muévela de sitio dentro de la lista.' }),
    mk('Arrastra el botón + hasta la lista', ':sparkle', { when: T, slot: 'eve', notes: 'La tarea nueva nace justo donde la sueltas.' }),
    mk('Escribe «Llamar a Ana mañana a las 10»', ':chat-circle-dots', { heading: h2, notes: 'La fecha, la hora, la repetición, #etiquetas y @proyectos se entienden solos.' }),
    mk('Crea tu primer proyecto', ':folder', { heading: h2, check: [{ id: 'a', t: 'Ponle nombre, icono y color', d: false }, { id: 'b', t: 'Añade secciones', d: false }, { id: 'c', t: 'Ponle fecha límite', d: false }] }),
    mk('Agrupa proyectos en áreas', ':folder-open', { heading: h2 }),
  ] };
}
function seedGuide() { const g = guideDocs(); tx('Guía añadida', put => { put('projects', g.project.id, g.project); g.tasks.forEach(t => put('tasks', t.id, t)); }); }
