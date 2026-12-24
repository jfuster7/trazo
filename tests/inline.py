# La tarjeta de tarea nueva se abre dentro de la página, en primer lugar, y deja todo como estaba
from lib import *
ok=lambda n,c,x='':print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
for h,seed in ((852,True),(667,True),(852,False)):
    a=App(h=h,seed=seed); p=a.p; E=p.evaluate; t=p.wait_for_timeout
    def new(): b=a.box('.fab'); p.touchscreen.tap(b['x']+30,b['y']+30); t(400); p.locator('.menu button').first.click(); t(900)
    R="(()=>{const c=$('.tcard').getBoundingClientRect(),l=$('[data-page=hoy] .list').getBoundingClientRect(),q=$('[data-page=hoy] .seg').getBoundingClientRect(),n=$('[data-page=hoy] .list [data-k]').getBoundingClientRect();return {top:c.top,bot:c.bottom,list:l.top,seg:q.bottom,next:n.top}})()"
    new(); r=E(R); ok(f'{h} {seed}: primera posición, bajo los filtros',abs(r['top']-r['list']-6)<1.5 and r['top']>=r['seg']-1,r); ok('la lista le hace sitio',r['next']>r['bot'],r); ok('no la tapa el teclado',r['bot']<h*.54,r); ok('foco en el título',E("document.activeElement.id")=='q-title'); a.shot(f'i{h}{int(seed)}')
    p.keyboard.type('Una tarea con un título bastante largo para que ocupe dos líneas'); t(500); r=E(R); ok('al crecer sigue sin taparse',r['bot']<h*.54 and r['next']>r['bot'],r)
    p.keyboard.press('Enter'); t(1100); ok('se guarda la primera',E("$('[data-page=hoy] .row').innerText").startswith('Una tarea')); ok('todo vuelve a su sitio',E("[$('[data-page=hoy] .list').style.paddingTop,$('[data-page=hoy] .wrap').style.paddingBottom,$('[data-page=hoy] .scroll').scrollTop].join()")==',,0',E("$('[data-page=hoy] .scroll').scrollTop"))
    E("setPref({name:'x'});UI.seg='done';commit()"); t(400); new(); ok('desde Hechas pasa a Por hacer',E('UI.seg')=='todo'); p.mouse.click(200,h-200); t(900); ok('tocar fuera la cierra',E('UI.card')is None); print(a.err); a.close()
