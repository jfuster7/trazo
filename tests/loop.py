# Lo que pidieron los auditores: deshacer sin perder nada, horas, volver y abrir, listas sin saltos, giro
from lib import *
import sys
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print(('OK  ' if c else 'FALLO ')+n,'' if c else x)
a=App(w=430,h=932); p=a.p; E=p.evaluate; t=p.wait_for_timeout
E("window.byT=s=>all('tasks').find(x=>x.title.startsWith(s))")
# horas
for s,want in [('Estudiar 2 h',['Estudiar 2 h',None]),('Cena esta noche a las 9',['Cena','21:00']),('Tren a las 8 y media',['Tren','08:30']),('Reunión a las 5',['Reunión','17:00']),('Despertarme a las 6',['Despertarme','06:00']),('Cita a las 10 menos cuarto',['Cita','09:45']),('RDV chantier 8h30',['RDV chantier','08:30']),('Gym por la mañana a las 6',['Gym','06:00']),('Vuelo 06:15',['Vuelo','06:15']),('Llamar a las 18h',['Llamar','18:00']),('Dormir 8h',['Dormir 8h',None]),('Vuelo de 12h a Tokio',['Vuelo de 12h a Tokio',None]),('Réunion à 14h30',['Réunion','14:30']),('RDV demain à 8h',['RDV','08:00']),('Livraison 8h-10h',['Livraison 8h-10h',None]),('Travaux de nuit 23h à 5h',['Travaux de nuit 23h à 5h',None]),('Turno de 8h a 17h',['Turno de 8h a 17h',None]),('Réunion le 12 à 9h',['Réunion','09:00']),('Clase de 9:00-10:30',['Clase de 9:00-10:30',None]),('Clase de 9:00 a 10:30',['Clase de 9:00 a 10:30',None]),('Comer a la 1 del mediodía',['Comer','13:00']),('Réunion le 12 janvier à 9h',['Réunion','09:00']),('Cena esta noche a las 12',['Cena','00:00']),('Bus sábado a la 1 de la noche',['Bus','01:00'])]:
    r=E("s=>{const r=parseText(s,[]);return [r.title,r.patch.time||null]}",s); ok(s,r==want,r)
ok('dentro de 3 días',E("parseText('Pagar dentro de 3 días',[]).patch.when===addDays(today(),3)"))
for q,n in [('Cena esta noche a las 12',1),('RDV demain à 8h',1),('Payer dans 3 jours',3)]: ok('día de «'+q+'»',E("([s,n])=>parseText(s,[]).patch.when===addDays(today(),n)",[q,n]),E("s=>parseText(s,[]).patch.when",q))
ok('lunes con su número',E("(()=>{const d=nextWd(1),r=parseText('Cita el lunes '+(+d.slice(8)),[]);return r.title==='Cita'&&r.patch.when===d})()"))
# deshacer conserva lo escrito después
E("setWhen([byT('Mejorar').id],{when:today(),slot:'eve'})"); t(700); E("editTask(byT('Mejorar').id,{title:'Mejorar mucho'},true)"); E("UI.toast.undo()"); t(500)
ok('deshacer no pisa el título',E("byT('Mejorar mucho')&&byT('Mejorar mucho').slot==='pm'"),E("JSON.stringify(byT('Mejorar'))"))
# quitar la fecha en la tarea abierta y deshacer: vuelven repetición y hora
E("(()=>{const x=byT('Despertarse');openTask(x.id);setWhen([x.id],{when:null,some:false,slot:'',time:null,repeat:null});closeTask()})()"); t(600)
ok('aviso al salir de la lista',E("!!UI.toast")); E("UI.toast.undo()"); t(400); ok('deshacer devuelve la repetición',E("!!byT('Despertarse').repeat"))
E("(()=>{const x=byT('Gym');openTask(x.id);setWhen([x.id],{when:null,some:true,time:null,slot:'',repeat:null});openTask(byT('Enviar').id)})()"); t(700)
ok('también avisa al abrir otra',E("UI.toast&&/Algún/.test(UI.toast.text)"),E("UI.toast&&UI.toast.text")); E("UI.toast.undo()"); t(500); ok('vuelve la hora',E("byT('Gym').time==='08:00'")); E("closeTask()"); t(500)
E("openTask(byT('Enviar').id)"); t(300); p.locator('.row.open .ed-ti').fill(''); E("closeTask()"); t(400); ok('un título vaciado se recupera',E("!!byT('Enviar')"))
# varias hechas con repetidas
E("UI.sel=new Set([byT('Despertarse').id,byT('Gym').id]);doneMany([...UI.sel]);UI.sel=null;commit()"); t(500); E("UI.toast.undo()"); t(500); ok('varias hechas y deshacer',E("!byT('Despertarse').done&&!byT('Gym').done&&all('tasks').filter(x=>x.title==='Despertarse a la hora'&&!x.done).length===1"))
E("toggleDone(byT('Gym').id)"); t(1700); ok('completar ofrece deshacer',E("UI.toast&&UI.toast.text==='Completada'")); p.locator('.toast button').click(); t(500); ok('y lo devuelve',E("!byT('Gym').done"))
# al borrar, la vecina no salta
def jump(act,sel):
    E("""s=>{const n=[...document.querySelectorAll('.page:not([hidden]) .row')].find(x=>x.textContent.includes(s));window.__y=[];const f=()=>{window.__y.push(n.getBoundingClientRect().top);window.__y.length<50&&requestAnimationFrame(f)};f()}""",sel); E(act); t(900)
    y=E("window.__y"); return max(abs(y[i+1]-y[i]) for i in range(len(y)-1)),y[-1]-y[0]
m,d=jump("trashTasks([byT('Revisar').id])",'Planificar'); ok('borrar: la lista sube sin saltos',m<14 and d<-30,(m,d)); E("UI.toast.undo()"); t(600)
m,d=jump("openTask(byT('Mejorar').id)",'Planificar'); m2,_=jump("closeTask()",'Planificar'); ok('abrir y cerrar sin salto final',E("(()=>{const y=window.__y,n=y.length;return Math.abs(y[1]-y[0])<3})()"),(m,m2))
# calendario primero y hora después
E("openQuick({})"); t(300); p.keyboard.type('Llamar a Ana'); p.locator('.q-bar button').first.click(); t(500); p.locator('.pop .cal-m:not([inert]) button').nth(1).click(); t(700); p.locator('#q-title').click(); p.keyboard.press('End'); p.keyboard.type(' a las 10'); p.keyboard.press('Enter'); t(700)
ok('la hora escrita después vale',E("byT('Llamar a Ana').time==='10:00'&&byT('Llamar a Ana').when===addDays(today(),1)"),E("JSON.stringify(byT('Llamar'))"))
# volver y abrir otra enseguida
E("UI.tab='proyectos';commit()"); t(300)
for ms in (120,200,320):
    E("push('upcoming')"); t(700); E("back()"); t(ms); E("push('inbox')"); t(900); ok(f'volver y abrir a los {ms} ms',E("UI.stack.length===1&&UI.stack[0].type==='inbox'&&document.querySelectorAll('.page.push').length===1&&document.querySelector('.page.push').getBoundingClientRect().left===0")); E("back()"); t(700)
ok('la pestaña queda en su sitio',E("!document.querySelector('[data-page=proyectos]').style.transform"))
# restaurar con su proyecto
E("(()=>{const x=byT('Comprar maleta');tx(null,put=>{put('tasks',x.id,{trash:Date.now()});put('projects',x.project,{trash:Date.now()})});push('trash')})()"); t(600); p.locator('.page.push .row',has_text='Comprar maleta').click(); t(500); p.locator('.sheet .li',has_text='Restaurar').click(); t(700); ok('restaurar devuelve también el proyecto',E("!byT('Comprar maleta').trash&&!S.projects[byT('Comprar maleta').project].trash")); E("back()"); t(600)
# Programadas: arrastrar a otro día
E("push('upcoming')"); t(700); x,y,w,h=a.row('Validar con obra'); d=p.locator('.d-head').nth(1).bounding_box(); a.drag([(x+150,y+18),(x+150,d['y']+d['height']+14)],hold=450,settle=250); t(700); ok('Programadas: soltar cambia el día',E("byT('Validar').when")==E("document.querySelectorAll('.d-head')[1].dataset.group"),E("byT('Validar').when")); E("back()"); t(600)
# giro con la tarjeta abierta
E("UI.tab='hoy';commit()"); p.set_viewport_size({'width':932,'height':430}); t(400); E("openQuick({})"); t(500); p.set_viewport_size({'width':430,'height':932}); t(700); r=E("(()=>{const r=document.querySelector('.tcard').getBoundingClientRect();return [r.left,r.right,r.top]})()"); ok('el giro recoloca la tarjeta',r[0]>=0 and r[1]<=430,r); E("closeCard()"); t(500)
# notas largas: Listo a la vista
E("(()=>{const x=byT('Gym');editTask(x.id,{notes:Array(60).fill('línea').join('\\n')});openTask(x.id)})()"); t(900); r=p.locator('.t-bar .ok').bounding_box(); ok('Listo siempre a la vista',r['y']+r['height']<932,r); E("closeTask()"); t(500)
# cerrar con la página bajada: ni recorte ni salto
E("(()=>{const x=byT('Sin móvil');editTask(x.id,{notes:Array(20).fill('línea').join('\\n')});openTask(x.id)})()"); t(900); E("document.querySelector('[data-page=hoy] .scroll').scrollTop=9999"); t(300)
E("window.__s=[];(()=>{const sc=document.querySelector('[data-page=hoy] .scroll');const f=()=>{window.__s.push(sc.scrollTop);window.__s.length<60&&requestAnimationFrame(f)};f()})()"); E("closeTask()"); t(1200); y=E("window.__s"); m=max(abs(y[i+1]-y[i]) for i in range(len(y)-1)); ok('cerrar una larga no recorta de golpe',m<70 and abs(y[0]-y[-1])>100,(m,y[0],y[-1])); ok('la página recupera su alto',E("!document.querySelector('[data-page=hoy] .wrap').style.minHeight"))
ok('la tira sólo deja tres semanas accesibles',E("document.querySelectorAll('.day:not([inert])').length")==21)
E("setDay(addDays(today(),21))"); t(1200); ok('y acompaña al cambiar de semana',E("(()=>{const d=document.querySelector('.day.on');return !d.inert&&document.querySelectorAll('.day:not([inert])').length===21})()")); E("setDay(today())"); t(1000)
# completar varias seguidas con la página al final
E("document.querySelector('[data-page=hoy] .scroll').scrollTop=9999"); t(200); E("window.__s=[];(()=>{const sc=document.querySelector('[data-page=hoy] .scroll');const f=()=>{window.__s.push(sc.scrollTop);window.__s.length<220&&requestAnimationFrame(f)};f()})()"); E("window.__d=[];['Planificar','Sin móvil','Mejorar'].forEach((x,i)=>setTimeout(()=>{const k=byT(x).id;window.__d.push(k);toggleDone(k)},i*150))"); t(3800); y=E("window.__s"); m=max(abs(y[i+1]-y[i]) for i in range(len(y)-1)); ok('completar tres seguidas al final no salta',m<14,m); ok('y se deshacen juntas',E("(UI.toast.undo(),window.__d.every(k=>!S.tasks[k].done))")); t(600)
# aviso más nuevo
E("toggleDone(byT('Gym').id)"); t(300); E("trashTasks([byT('Planificar').id])"); t(1500); ok('Completada no pisa un aviso más nuevo',E("UI.toast&&UI.toast.text==='En la papelera'"),E("UI.toast&&UI.toast.text")); E("UI.toast.undo()"); t(500)
# última de su grupo
E("commit()"); t(400); x,y0,w,h=a.row('Despertarse'); g=p.locator('.page:not([hidden]) .g-head',has_text='Por la noche').bounding_box()
E("window.__f=[];(()=>{const f=()=>{const n=[...document.querySelectorAll('.page:not([hidden]) .g-head')].find(x=>x.textContent.includes('noche'));window.__f.push(n?n.getBoundingClientRect().top:0);window.__f.length<140&&requestAnimationFrame(f)};window.__go=f})()"); a.drag([(x+150,y0+18),(x+150,g['y']+50)],hold=450,settle=350); E("window.__go()"); t(1600); y=[q for q in E("window.__f") if q]; m=max(abs(y[i+1]-y[i]) for i in range(len(y)-1)); ok('soltar la última de un grupo no salta',m<14,m)
print('fallos:',bad,[e for e in a.err if '404' not in e]); a.close()
