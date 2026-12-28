from lib import *
a=App(); p=a.p; ok=lambda n,c,x='':print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
E=p.evaluate; T=lambda i,f:E(f"S.tasks['{i}']&&S.tasks['{i}'].{f}")
print(E("[...document.querySelectorAll('.week,.strip,.strip-in,.day-th,.day.on')].map(e=>[e.className,e.getBoundingClientRect().top,e.getBoundingClientRect().height])"))
# completar tocando
x,y,w,h=a.row('Planificar'); 
p.evaluate("document.querySelector('[data-page=hoy] .scroll').scrollTop=200"); p.wait_for_timeout(100); x,y,w,h=a.row('Planificar'); p.touchscreen.tap(x+36,y+22); p.wait_for_timeout(450); a.shot('g1'); ok('tocar completa',T('t6','done')); ok('se queda un momento',p.locator('.row',has_text='Planificar').count()>0)
p.wait_for_timeout(1500); ok('luego se pliega',p.locator('[data-page=hoy] .row',has_text='Planificar').count()==0)
# deslizar derecha
E("document.querySelector('[data-page=hoy] .scroll').scrollTop=0"); p.wait_for_timeout(100)
x,y,w,h=a.row('Gym'); a.drag([(x+60,y+20),(x+170,y+22)],end=False); p.wait_for_timeout(200); a.shot('g2'); a.touch('touchEnd'); p.wait_for_timeout(300); ok('deslizar dcha completa',T('t2','done')); p.wait_for_timeout(1500)
# repetición
x,y,w,h=a.row('Despertarse'); a.drag([(x+60,y+20),(x+190,y+22)]); p.wait_for_timeout(1700); ok('la repetida crea la siguiente',E("Object.values(S.tasks).filter(t=>t.title.startsWith('Despertarse')&&!t.done&&t.when===addDays(today(),1)).length")==1)
# corto: no hace nada
x,y,w,h=a.row('Revisar planos'); a.drag([(x+60,y+20),(x+100,y+20)],settle=150); p.wait_for_timeout(500); ok('deslizar poco no hace nada',not T('t3','done') and E("UI.sheets.length")==0)
# izquierda: programar
x,y,w,h=a.row('Revisar planos'); a.drag([(x+300,y+20),(x+190,y+20)],end=False); p.wait_for_timeout(200); a.shot('g3'); a.touch('touchEnd'); p.wait_for_timeout(800); ok('deslizar izda abre programar',E("UI.sheets.length")==1); a.shot('g4')
# arrastrar la hoja para cerrar
ok('programar es una tarjeta emergente',E("!!$('.pop')")); E("closeSheet(UI.sheets[0])"); p.wait_for_timeout(500); E("pickMove(['t3'])"); p.wait_for_timeout(700)
b=a.box('.sheet-head'); a.drag([(200,b['y']+15),(200,b['y']+420)]); p.wait_for_timeout(700); ok('la hoja se cierra arrastrando',E("UI.sheets.length")==0)
# izquierda del todo: papelera
x,y,w,h=a.row('Revisar planos'); a.drag([(x+330,y+20),(x+30,y+20)],end=False); p.wait_for_timeout(200); a.shot('g5'); a.touch('touchEnd'); p.wait_for_timeout(900); ok('hasta el final: papelera',T('t3','trash')); 
p.locator('.toast button').click(); p.wait_for_timeout(600); ok('deshacer',not T('t3','trash'))
# menú con pulsación larga
x,y,w,h=a.row('Enviar avances'); a.drag([(x+120,y+20)],hold=520,end=True); p.wait_for_timeout(700); a.shot('g6'); ok('menú al mantener',E("!!UI.menu")); ok('sin abrir tarea',not E("UI.open")); p.touchscreen.tap(20,60); p.wait_for_timeout(500); ok('menú cerrado',not E("!!UI.menu"))
# reordenar
x,y,w,h=a.row('Enviar avances'); x2,y2,_,h2=a.row('Mejorar'); a.drag([(x+120,y+20),(x+120,y2+h2-5)],hold=450,end=False,settle=350); a.shot('g7'); a.touch('touchEnd'); p.wait_for_timeout(900); ok('reordena',E("Q.day(today()).filter(t=>t.slot==='pm').map(t=>t.id).join()")=='t3,t5,t4',E("Q.day(today()).map(t=>t.id+t.slot).join()")); ok('sin restos',E("[...document.querySelectorAll('.row')].every(r=>!r.style.transform)&&!document.body.classList.contains('dragging')&&!G.busy"))
# mover a otro grupo
x,y,w,h=a.row('Revisar planos'); x2,y2,_,h2=a.row('Sin móvil'); a.drag([(x+120,y+20),(x+120,y2+h2-2)],hold=450,settle=350); p.wait_for_timeout(900); ok('cambia de momento',T('t3','slot')=='eve',T('t3','slot'))
# soltar en un día
x,y,w,h=a.row('Cerrar versión'); b=a.box('.day.on'); K=E("(()=>{const v=$('.strip').getBoundingClientRect(),d=$$('.day').filter(n=>{const r=n.getBoundingClientRect();return r.left>=v.left-2&&r.right<=v.right+2&&!n.classList.contains('today')});return d[d.length-1].dataset.day})()"); D=p.locator(f'.day[data-day="{K}"]').bounding_box(); a.drag([(x+120,y+20),(D['x']+20,D['y']+30)],hold=450,end=False,settle=350); a.shot('g8'); a.touch('touchEnd'); p.wait_for_timeout(1000); ok('soltar en otro día',T('t8','when')==K,T('t8','when'))
# botón +
f=a.box('.fab'); x,y,w,h=a.row('Enviar avances'); a.drag([(f['x']+30,f['y']+30),(200,y+4)],end=False,settle=400); a.shot('g9'); a.touch('touchEnd'); p.wait_for_timeout(700); ok('+ abre tarjeta con momento',E("UI.card&&UI.card.preset.slot")=='pm',E("UI.card&&UI.card.preset"))
p.keyboard.type('Llamar a Ana mañana a las 10 #casa'); p.wait_for_timeout(500); a.shot('g10'); p.keyboard.press('Enter'); p.wait_for_timeout(900); ok('lenguaje natural',E("Object.values(S.tasks).some(t=>t.title==='Llamar a Ana'&&t.time==='10:00'&&t.when===addDays(today(),1)&&t.tags[0]==='casa')"),E("Object.values(S.tasks).pop()")); a.shot('g11')
# tirar para buscar
E("document.querySelector('[data-page=hoy] .scroll').scrollTop=0"); a.drag([(200,60),(200,330)],end=False); p.wait_for_timeout(200); a.shot('g12'); a.touch('touchEnd'); p.wait_for_timeout(900); ok('tirar abre buscar',E("UI.stack.length&&UI.stack[0].type")=='search'); ok('foco en buscar',E("document.activeElement.id")=='q-search'); p.keyboard.type('pla'); p.wait_for_timeout(400); a.shot('g13')
# volver con el borde
a.drag([(6,500),(180,505)],end=False); p.wait_for_timeout(150); a.shot('g14'); a.drag([(180,505),(330,505)]) ; p.wait_for_timeout(900); ok('borde vuelve',E("UI.stack.length")==0)
print(a.err); a.close()
