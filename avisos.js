// Trazo · avisos: notificaciones de las tareas con hora (Web Push). El servidor las manda aunque la app esté cerrada
'use strict';
const AV = (() => {
  const K = 'trazo:avisos', get = () => { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } }, put = v => { try { v ? localStorage.setItem(K, JSON.stringify(v)) : localStorage.removeItem(K); } catch (e) { } };
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)), home = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const perm = () => can() ? Notification.permission : 'no', on = () => !!get() && perm() === 'granted' && SY.st.in;
  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone, device = () => /iPad/.test(navigator.userAgent) ? 'iPad' : iOS ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'ordenador';
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const info = text => openSheet({ title: 'Avisos', body: () => html`<p class="note">${text}</p>` });
  let busy = false;

  // deja este dispositivo apuntado en el servidor; si la clave ha cambiado, se apunta de nuevo
  async function subscribe() {
    const { key } = await SY.call('push'), reg = await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription();
    if (s && s.options && s.options.applicationServerKey && b64(s.options.applicationServerKey) !== key) { await s.unsubscribe(); s = null; }
    s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(key) });
    const sub = s.toJSON(), tz = zone(); await SY.call('push', { method: 'POST', body: JSON.stringify({ sub, tz, name: device() }) });
    put({ at: Date.now(), tz, end: sub.endpoint }); return sub;
  }
  async function enable() {
    if (busy) return;
    if (!can()) return info(iOS && !home ? 'Los avisos funcionan en la app de la pantalla de inicio. Abre Trazo desde su icono y actívalos allí.' : iOS ? 'Este iPhone necesita iOS 16.4 o posterior para recibir avisos.' : 'Este navegador no admite avisos.');
    if (!SY.st.in) return info('Los avisos los manda el servidor: activa antes la sincronización.');
    busy = true;
    try {
      const p = perm() === 'granted' ? 'granted' : await Notification.requestPermission(); // tiene que salir de un toque
      if (p !== 'granted') { if (p === 'denied') blocked(); return; }
      await subscribe(); toast('Avisos activados');
    } catch (e) { console.warn('avisos', e.name, e.message); toast('No se han podido activar. Comprueba la conexión e inténtalo otra vez.'); }
    finally { busy = false; commit({ anim: false }); }
  }
  const blocked = () => info(iOS ? 'El iPhone tiene bloqueados los avisos de Trazo. Actívalos en Ajustes > Notificaciones > Trazo y vuelve aquí.' : 'Los avisos de esta página están bloqueados en los ajustes del navegador.');
  async function disable(quiet) {
    const v = get(); if (!v) return; put(null); commit({ anim: false });
    try { await SY.call('push', { method: 'DELETE', body: JSON.stringify({ endpoint: v.end }) }); } catch (e) { }
    try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) { }
    if (!quiet) toast('Avisos desactivados en este dispositivo');
  }
  // una vez al día, y al cambiar de zona horaria, se renueva y se programa lo que falte
  async function check() {
    const v = get(); if (!v || busy || !can() || perm() !== 'granted') return; if (Date.now() - v.at < 72e6 && v.tz === zone()) return;
    busy = true; try { await subscribe(); } catch (e) { console.warn('avisos', e.message); } busy = false;
  }
  async function test() {
    try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(), sub = s ? s.toJSON() : await subscribe(); await SY.call('push', { method: 'POST', body: JSON.stringify({ sub, tz: zone(), test: true }) }); toast('Te llegará en unos 15 segundos. Puedes salir de la app.'); }
    catch (e) { toast('No se ha podido enviar. Inténtalo otra vez.'); }
  }
  function menu() {
    if (get() && perm() === 'denied') return blocked();
    if (!on()) return perm() === 'denied' ? blocked() : actions('Avisos', [{ icon: 'bell', label: 'Activar los avisos', fn: enable }], 'Recibe una notificación a la hora de cada tarea, aunque Trazo esté cerrada.');
    actions('Avisos', [{ icon: 'bell', label: 'Enviar un aviso de prueba', fn: test }, { icon: 'x', label: 'Desactivar en este dispositivo', danger: 1, fn: () => disable() }], 'Las tareas con hora te avisan a esa hora. Puedes cambiarlo en cada tarea, debajo de la hora.');
  }
  // al tocar un aviso se abre su tarea
  function show(id) {
    const t = S.tasks[id]; if (!t || t.trash) return; if (UI.open === id) return; if (UI.card) closeCard(); UI.sheets.slice().forEach(s => closeSheet(s));
    if (UI.open) closeTask(false); const T = today();
    if (!t.done && t.when && t.when <= T) { Object.assign(UI, { tab: 'hoy', stack: [], day: T, seg: 'todo' }); commit({ anim: false }); if ($(`.page:not([hidden]) .row[data-id="${id}"]`)) return openTask(id); }
    if (t.done) return toast('Ya está hecha'); UI.stack = []; UI.tab = 'proyectos'; t.project ? push('project', t.project) : t.area ? push('area', t.area) : push(t.when ? 'upcoming' : 'inbox');
    if ($(`.page:not([hidden]) .row[data-id="${id}"]`)) openTask(id);
  }
  // el toque queda apuntado en el dispositivo por si iOS abre la app sin decirle cuál era
  async function tapped() {
    try { const r = await caches.match('/aviso', { cacheName: 'trazo-aviso' }); if (!r) return; const { t, at } = await r.json(); await caches.delete('trazo-aviso'); if (t && Date.now() - at < 6e4) show(t); } catch (e) { }
  }
  function start() {
    const id = new URLSearchParams(location.search).get('t'); if (id) history.replaceState(null, '', location.pathname);
    if (!('serviceWorker' in navigator) || !window.caches) return; tapped().then(() => id && show(id));
    navigator.serviceWorker.addEventListener('message', e => e.data && e.data.aviso && tapped());
    document.addEventListener('visibilitychange', () => document.hidden || setTimeout(tapped, 60));
  }
  const label = () => on() ? 'Activados' : perm() === 'denied' ? 'Bloqueados' : 'Desactivados';
  return { on, enable, disable, check, menu, label, start, show, test };
})();
