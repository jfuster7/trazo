from lib import *
ok=lambda n,c,x='':print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
a=App(); p=a.p; E=p.evaluate; t=lambda s:p.wait_for_timeout(s)
def tab(i): b=a.box('.tabs button',i); p.touchscreen.tap(b['x']+b['width']/2,b['y']+25); t(600)
menu=lambda l:(p.locator('.menu button',has_text=l).click(),t(700))
tab(1); b=a.box('.fab'); p.touchscreen.tap(b['x']+30,b['y']+30); t(500); a.shot('f1'); menu('Nueva área'); p.keyboard.type('Salud'); p.keyboard.press('Enter'); t(800); ok('área creada',E("areas().map(a=>a.title).join()")=='Trabajo,Casa,Salud')
b=a.box('.fab'); p.touchscreen.tap(b['x']+30,b['y']+30); t(500); menu('Nuevo proyecto'); p.keyboard.type('Media maratón'); p.locator('.tcard .chip',has_text='Salud').click(); t(100); p.locator('.tcard .ok').click(); t(1500)
ok('proyecto creado y abierto',E("(()=>{const q=openProjects().find(p=>p.title==='Media maratón');return q&&S.areas[q.area].title==='Salud'&&UI.stack[0].id===q.id})()"))
b=a.box('.fab'); p.touchscreen.tap(b['x']+30,b['y']+30); t(500); p.keyboard.type('Comprar zapatillas'); p.keyboard.press('Enter'); t(900); ok('tarea hereda proyecto',p.locator('.page.push .row',has_text='zapatillas').count()==1)
p.locator('.page.push .bar .rnd').nth(1).click(); t(500); menu('Completar proyecto'); t(600); ok('proyecto terminado',E("Q.log()[0].isProject&&!UI.stack.length")); p.locator('.toast button').click(); t(500); ok('deshacer proyecto',E("openProjects().length")==4)
p.locator('.li',has_text='Programadas').click(); t(900); a.shot('f2'); p.locator('.page.push .bar .rnd').first.click(); t(700)
p.locator('.li',has_text='Cualquier').click(); t(900); p.locator('.page.push .bar .rnd').nth(1).click(); t(400); r=p.locator('.page.push .row'); r.nth(0).click(); r.nth(1).click(); t(200); a.shot('f3'); n=E("UI.sel.size"); p.locator('.sb-b button',has_text='Mover').click(); t(800); a.shot('f4'); p.locator('.opts .li',has_text='Casa').click(); t(900); ok('mover varias',n==2 and E("Q.area('a2').length")==3,E("Q.area('a2').length"))
tab(1); t(700); tab(2); t(300); p.locator('.li',has_text='Apariencia').click(); t(700); a.shot('f5'); p.locator('.opts .li',has_text='Oscura').click(); t(900); ok('modo oscuro',E("getComputedStyle(document.body).backgroundColor")=='rgb(14, 14, 15)'); a.shot('f6')
p.locator('.li',has_text='Gestos').scroll_into_view_if_needed(); p.locator('.li',has_text='Gestos').click(); t(900); a.shot('f7'); p.locator('.page.push .bar .rnd').first.click(); t(700)
E("trashTasks(['t2','t3'])"); p.locator('.li',has_text='Papelera').click(); t(900); p.locator('.page.push .bar .rnd').nth(1).click(); t(700); p.locator('.opts .li').click(); t(900); ok('vaciar papelera',E("!S.tasks.t2&&Q.trash().length===0"))
E("UI.stack=[];commit();push('backup')"); t(800); j=E("JSON.stringify({app:'trazo',tasks:{k1:{id:'k1',title:'De la copia'}},projects:{},areas:{}})"); open('/tmp/c.json','w').write(j); p.set_input_files('#imp','/tmp/c.json'); t(600); ok('recuperar copia',E("S.tasks.k1.title")=='De la copia'); 
# el teclado Escape y arrastrar pestañas
E("setPref({mode:'light'});UI.stack=[];commit()"); b0=a.box('.tabs button',2); b1=a.box('.tabs button',0); a.drag([(b0['x']+40,b0['y']+25),(b1['x']+30,b1['y']+25)]); t(700); ok('arrastrar la barra cambia de sección',E("UI.tab")=='hoy')
# desplazar la lista no dispara gestos
E("for(let i=0;i<15;i++){const n=newTask({title:'Extra '+i,when:today()});S.tasks[n.id]=n}commit({anim:false})"); x,y,w,h=a.row('Despertarse') if 0 else (0,500,0,0); a.drag([(200,650),(200,250)]); t(600); ok('desplazar no abre ni levanta',E("!UI.open&&!UI.menu&&!G.busy&&document.querySelector('[data-page=hoy] .scroll').scrollTop>150"),E("document.querySelector('[data-page=hoy] .scroll').scrollTop"))
print(a.err); a.close()
