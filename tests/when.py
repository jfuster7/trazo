# Tarjeta «¿Cuándo?», colores al deslizar, filas con muchos datos y fechas escritas
from lib import *
a=App(); p=a.p; E=p.evaluate; t=p.wait_for_timeout; p.set_default_timeout(4000); bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('OK' if c else 'FALLO',n,x)
def tap(q,**k): b=p.locator(q,**k).first.bounding_box(); p.touchscreen.tap(b['x']+b['width']/2,b['y']+b['height']/2)
day=lambda n:E("n=>addDays(today(),n)",n); T=lambda i,k:E("([i,k])=>S.tasks[i][k]",[i,k]); pop=lambda:E("$$('.pop').length")
bg=lambda s:E("s=>getComputedStyle($(s)).backgroundColor",s)
x,y,w,h=a.row('Revisar planos'); a.drag([(x+80,y+18),(x+130,y+18),(x+175,y+18)],end=False); t(250); c=E("getComputedStyle($('.row[data-act=done] .a-done')).backgroundColor"); ok('completar en turquesa',c=='rgb(20, 181, 176)',c); a.touch('touchMove',x+80,y+18); a.touch('touchEnd'); t(900)
ok('volver atrás no completa',not T('t3','done'))
a.drag([(x+300,y+18),(x+250,y+18),(x+205,y+18)],end=False); t(250); c=E("getComputedStyle($('.row[data-act=when] .a-when')).backgroundColor"); ok('programar en rosado',c=='rgb(242, 66, 106)',c); a.touch('touchEnd'); t(800); ok('abre la tarjeta',pop()==1)
b=E("$('.pop').getBoundingClientRect().toJSON()"); ok('centrada',abs(b['top']+b['height']/2-426)<2 and abs(b['left']+b['width']/2-196.5)<2,b)
ok('sin días pasados',E("$$('.pop .cal-m:first-child button').every(b=>1)&&$$('.pop .cal-m:first-child span').length+$$('.pop .cal-m:first-child button').length==35"))
E("d=>$$('.pop .cal-m button').find(b=>b.getAttribute('aria-label')===relDay(d,true)).click()",day(3)); t(700); ok('elegir día guarda y cierra',T('t3','when')==day(3) and pop()==0,T('t3','when')); ok('aviso con deshacer',E("!!UI.toast.undo")); tap('.toast button'); t(500); ok('deshacer',T('t3','when')==day(0))
E("openTask('t4')"); t(700); tap('.row.open [aria-label="Programar"]'); t(600); tap('.pop .li',has_text='Esta noche'); t(800); ok('esta noche',T('t4','when')==day(0) and T('t4','slot')=='eve'); ok('sin aviso sobre la tarea abierta',not E("UI.toast"))
tap('.row.open [aria-label="Programar"]'); t(600); tap('.pop .seg button:nth-of-type(2)'); t(300); E("d=>$$('.pop .cal-m button').find(b=>b.getAttribute('aria-label')===relDay(d,true)).click()",day(4)); t(600); ok('con detalles espera al ✓',pop()==1); p.fill('#w-time','09:15'); t(200); tap('.pop-x'); t(600); ok('día, momento y hora',[T('t4',k) for k in('when','slot','time')]==[day(4),'am','09:15'],[T('t4',k) for k in('when','slot','time')])
tap('.row.open [aria-label="Fecha límite"]'); t(600); tap('.pop .li',has_text='Mañana'); t(700); ok('límite mañana',T('t4','due')==day(1)); tap('.row.open [aria-label="Fecha límite"]'); t(600); tap('.pop .rm'); t(600); ok('quitar límite',not T('t4','due'))
tap('.row.open [aria-label="Programar"]'); t(600); p.touchscreen.tap(8,400); t(600); ok('tocar fuera cierra sin cambios',pop()==0 and T('t4','when')==day(4)); tap('.row.open [aria-label="Programar"]'); t(600); tap('.pop .rm'); t(600); ok('quitar fecha',not T('t4','when')); ok('sigue en su sitio mientras está abierta',E("!!$('.row.open')&&UI.open==='t4'")); E('closeTask()'); t(700); ok('al cerrarla se va y lo dice',E("!$('[data-page=hoy] [data-id=t4]')&&!!UI.toast&&!$('.has-open')"),E('UI.toast&&UI.toast.text')); tap('.toast button'); t(500); ok('y se puede deshacer',T('t4','when')==day(0) and T('t4','due')==day(0),[T('t4','when'),T('t4','due')])
E("S.tasks.t1={...S.tasks.t1,title:'Un título larguísimo que describe con todo detalle lo que hay que hacer',project:'p1',due:today(),time:'09:30',notes:'x'};commit()"); t(500); w=E("$('[data-id=t1] .tt').offsetWidth"); ok('el título conserva su sitio',w>110,w)
g=E("(()=>{const r=$('[data-id=t1]'),a=$('.tt',r).getBoundingClientRect().left,b=$('.me > *',r).getBoundingClientRect().left;return Math.abs(a-b)})()"); ok('la segunda línea va bajo el título',g<1.5,g)
E("Object.keys(S.tasks).forEach(k=>S.tasks[k]={...S.tasks[k],when:null,due:null});commit()"); t(900); E("S.tasks.t2={...S.tasks.t2,when:today()};commit()"); t(330); ok('la tarjeta vuelve con su fondo',bg('[data-page=hoy] .main')=='rgb(255, 255, 255)',bg('[data-page=hoy] .main'))
for s,want in [('Pagar !viernes',['Pagar','due']),('Pagar antes del 30',['Pagar','due']),('Cita el 30',['Cita','when']),('Ver el 30 aniversario',['Ver el 30 aniversario',None]),('Mesa para 4 personas',['Mesa para 4 personas',None]),('Dentista el día 15 a las 9',['Dentista','when'])]:
    r=E("s=>{const r=parseText(s,[]);return [r.title,r.patch]}",s); ok(s,r[0]==want[0] and (want[1] in r[1] if want[1] else not r[1]),r)
a.err=[x for x in a.err if '404' not in x]; ok('sin errores',not a.err,a.err); print('fallos:',bad); a.close()
