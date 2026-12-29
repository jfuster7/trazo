# El campo que recibe el foco no se mueve ni un punto desde el primer instante (si no, iOS dibuja el cursor donde empieza la animación)
from lib import *
ok=lambda n,c,x='':print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
a=App(); p=a.p; E=p.evaluate; t=p.wait_for_timeout
E("""window.track=()=>{window._f=[];const h=e=>{const i=e.target;if(!/INPUT|TEXTAREA/.test(i.tagName))return;document.removeEventListener('focusin',h);const t0=performance.now();const s=()=>{const r=i.getBoundingClientRect();_f.push([r.left,r.top,r.width].map(v=>+v.toFixed(1)).join(','));if(performance.now()-t0<800)requestAnimationFrame(s)};s()};document.addEventListener('focusin',h)}""")
def moves(n,fn):
    E('track()'); fn(); t(1000); f=E('_f'); ok(n,len(f)>10 and len(set(f))==1,sorted(set(f))[:4]+[len(f)])
moves('buscar tirando hacia abajo en Hoy',lambda:a.drag([(200,150),(200,420)],settle=60)); ok('es la página de búsqueda',p.locator('#q-search').count()==1 and E("document.activeElement.id")=='q-search'); a.shot('k1')
p.keyboard.type('gym'); t(300); a.shot('k2'); E('back()'); t(500); ok('vuelve a Hoy',E('UI.stack.length')==0 and E("$('[data-page=hoy]').style.transform")=='')
def tap(s): b=a.box(s); p.touchscreen.tap(b['x']+b['width']/2,b['y']+b['height']/2)
E("pickTab('proyectos')"); t(500); a.shot('k3'); moves('buscar en Proyectos',lambda:tap('[data-page=proyectos] .xf-b')); a.shot('k4'); tap('[data-page=proyectos] .xf-x'); t(500)
moves('tirar en Proyectos',lambda:a.drag([(200,150),(200,420)],settle=60)); E('closeFind()'); t(400)
E("pickTab('ajustes')"); t(500); moves('buscar en Ajustes',lambda:tap('[data-page=ajustes] .xf-b')); a.shot('k5'); E('closeFind()'); t(300); E("pickTab('hoy')"); t(400)
moves('+ en Hoy crea la tarea',lambda:tap('.fab')); ok('sin menú',E('!!UI.card&&!UI.menu')); p.keyboard.press('Escape'); t(500); E("pickTab('proyectos')"); t(400)
def new(i): tap('.fab'); t(400); p.locator('.menu button').nth(i).click()
for i,n in enumerate(('tarea nueva','proyecto nuevo','área nueva')): moves(n,lambda:new(i)); p.keyboard.press('Escape'); t(500)
# cerrar la búsqueda deslizando desde el borde
E("pickTab('hoy')"); t(500); a.drag([(200,150),(200,420)],settle=60); t(500); a.drag([(4,400),(330,400)]); t(900); ok('se cierra deslizando',E('UI.stack.length')==0)
print(a.err); a.close()
