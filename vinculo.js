// Trazo · vínculo con el widget del iPhone: el widget abre la web con su identificador y aquí se le da permiso
'use strict';
const VIN = (() => {
  const q = new URLSearchParams(location.search).get('vincular'); let id = /^[a-z2-7]{16}\d{4}$/.test(q || '') ? q : null;
  if (q !== null) history.replaceState(null, '', location.pathname);
  const send = (method, body) => SY.call('vinculo', { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  const Ask = ({ id, close }) => {
    const [st, set] = useState('');
    const go = async () => { set('va'); try { await send('POST', { id }); set('ok'); } catch (e) { set('mal'); } };
    return st === 'ok' ? html`<p class="note">Listo. Vuelve a la pantalla de inicio y toca «Actualizar» en el widget.</p><div class="opts"><button class="li" onClick=${close}><${Ic} n="check" s=${21} w=${1.6} /><span class="grow">Hecho</span></button></div>`
      : html`<p class="note">Comprueba que el widget muestra el código <b>${id.slice(-4)}</b>. Podrá ver tus tareas de estos días y marcarlas, pero no borrarlas ni cambiarlas.</p>${st === 'mal' ? html`<p class="note" role="alert">No se ha podido vincular. Comprueba la conexión e inténtalo otra vez.</p>` : ''}
      <div class="opts"><button class="li" disabled=${st === 'va'} onClick=${go}><${Ic} n="layout-grid" s=${21} w=${1.6} /><span class="grow">${st === 'va' ? 'Vinculando…' : 'Vincular widget'}</span></button><button class="li" onClick=${close}><${Ic} n="x" s=${21} w=${1.6} /><span class="grow">Ahora no</span></button></div>`;
  };
  // en cuanto hay sesión; si no la hay, antes se pide la contraseña
  function go() {
    if (!id) return; if (!SY.st.configured) return; if (!SY.st.in) { if (!SY.st.login) { SY.st.login = true; commit({ anim: false }); } return; }
    const v = id; id = null; openSheet({ title: 'Vincular el widget', body: ({ close }) => html`<${Ask} id=${v} close=${close} />` });
  }
  async function menu() {
    if (!SY.st.in) return toast('El widget necesita la sincronización activada');
    let n; try { n = (await send('GET')).n; } catch (e) { return toast('No hay conexión. Inténtalo otra vez.'); }
    if (!n) return openSheet({ title: 'Widget', body: () => html`<p class="note">No hay ningún widget vinculado. Toca «Vincular con Trazo» en el widget de tu iPhone.</p>` });
    actions('Widget', [{ icon: 'x', label: n > 1 ? `Desvincular los ${n} widgets` : 'Desvincular el widget', danger: 1, fn: async () => { try { await send('DELETE'); toast('Widget desvinculado'); } catch (e) { toast('No se ha podido desvincular. Inténtalo otra vez.'); } } }], 'Puede ver tus tareas de estos días y marcarlas. Si lo desvinculas, deja de actualizarse.');
  }
  return { go, menu };
})();
