import subprocess,time,urllib.request
from lib import *
PASS='contraseña de prueba'
srv=subprocess.Popen(['node',ROOT+'/tests/dev.mjs','8124'],stdout=subprocess.DEVNULL); time.sleep(1.5)
def tst(o=None): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8124/_test',data=json.dumps(o or {}).encode())).read())
def http(path,method='GET',data=None,h={}):
    try: r=urllib.request.urlopen(urllib.request.Request('http://localhost:8124'+path,method=method,data=data,headers=h)); return r.status,r.read().decode()
    except urllib.error.HTTPError as e: return e.code,e.read().decode()
rows=lambda:{r['clave']:r for r in tst()['rows']}
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
pw=sync_playwright().start(); b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); err=[]
def dev(dark=False):
    c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='es-ES',timezone_id='Europe/Zurich',color_scheme='dark' if dark else 'light',service_workers='block'); p=c.new_page(); p.on('pageerror',lambda e:err.append(str(e))); p.goto('http://localhost:8124/'); p.wait_for_timeout(900); return p
def sync(p): p.evaluate('SY.run()'); p.wait_for_function('!SY.st.busy',timeout=60000); p.wait_for_timeout(150)
def enter(p): p.locator('#pw').fill(PASS); p.locator('.login .pillb').click(); p.wait_for_function('SY.st.at>0',timeout=60000); p.wait_for_timeout(300)
# seguridad
ok('sin sesión no da datos',http('/api/sync')[0]==401); ok('sin sesión no escribe',http('/api/sync','POST',b'{"items":[]}',{'x-trazo':'1'})[0]==401)
ok('cookie falsa rechazada',http('/api/sync',h={'cookie':'__Host-trazo=9999999999.abc'})[0]==401)
# primer dispositivo, con tareas de antes
A=dev(); ok('pide contraseña',A.locator('.login').count()==1); A.screenshot(path='/tmp/s1.png')
A.locator('#pw').fill('mala'); A.locator('.login .pillb').click(); A.wait_for_timeout(1300); ok('contraseña mala',A.locator('.login .err').inner_text()=='Esa no es la contraseña.',A.locator('.login .err').inner_text())
A.evaluate(open(ROOT+'/tests/seed.js').read()); A.wait_for_timeout(300); n=A.evaluate('all("tasks").length+all("projects").length+all("areas").length')
enter(A); r=rows(); ok('sube lo que había',len(r)==n+1,(len(r),n+1)); ok('sin nada pendiente',A.evaluate('SY.pending().length')==0,A.evaluate('JSON.stringify(SY.pending()).slice(0,900)'))
ok('proyecto e icono en la fila',r['tasks/t3']['proyecto']=='Dossier de montaje' and r['tasks/t2']['icono']==':barbell',r['tasks/t2'])
c0=tst()['calls']; sync(A); ok('si no hay cambios, una sola consulta',tst()['calls']-c0==1,tst()['calls']-c0)
raw=lambda k:{'Icono proyecto':rows()[k]['iconop'],'Icono':rows()[k]['icono']}
ok('icono del proyecto y del área en sus filas',raw('tasks/t3')['Icono proyecto']==A.evaluate("icoOf(S.projects[S.tasks.t3.project])") and all(raw('areas/'+i)['Icono']==A.evaluate("i=>icoOf(S.areas[i],true)",i) for i in A.evaluate('Object.keys(S.areas)')),raw('tasks/t3'))
pr=A.evaluate('S.tasks.t3.project'); was=A.evaluate("i=>S.projects[i].emoji",pr); A.evaluate("i=>tx(null,q=>q('projects',i,{emoji:':star',own:true}))",pr); sync(A); ok('si cambia el icono, llega a sus tareas',raw('tasks/t3')['Icono proyecto']==':star'); ok('y no queda nada pendiente',A.evaluate('SY.pending().length')==0)
# segundo dispositivo
B=dev(True); B.screenshot(path='/tmp/s2.png'); enter(B); ok('otro dispositivo ve lo mismo',B.evaluate('canon(S.tasks)')==A.evaluate('canon(S.tasks)') and B.evaluate('S.settings.name')=='Juanjo'); ok('segundo no reenvía',B.evaluate('SY.pending().length')==0,B.evaluate('JSON.stringify(SY.pending()).slice(0,600)'))
# cambios cruzados en campos distintos
A.evaluate("editTask('t4',{title:'Enviar avances al equipo de obra'},true)"); B.evaluate("toggleDone('t4')"); sync(A); sync(B); sync(A)
ok('mezcla campo a campo',all(p.evaluate("S.tasks.t4.title==='Enviar avances al equipo de obra'&&!!S.tasks.t4.done") for p in (A,B)))
# el widget marca una que se repite
tst({'edit':'tasks/t1','props':{'Hecha':{'checkbox':True},'Hecha el':{'date':{'start':time.strftime('%Y-%m-%dT%H:%M:%S.000Z',time.gmtime())}}}}); sync(A); sync(B); sync(A)
sp=A.evaluate('S.tasks.t1.spawn'); ok('marcada en el widget: hecha y crea la siguiente',A.evaluate("!!S.tasks.t1.done&&S.tasks[S.tasks.t1.spawn].when===addDays(today(),1)"),sp); ok('la siguiente no sale doble',B.evaluate("all('tasks').filter(t=>t.title==='Despertarse a la hora').length")==2 and B.evaluate('S.tasks.t1.spawn')==sp)
tst({'edit':'tasks/t1','props':{'Hecha':{'checkbox':False},'Hecha el':{'date':None}}}); sync(A); sync(B); ok('desmarcada en el widget: quita la siguiente',A.evaluate("!S.tasks.t1.done&&all('tasks').filter(t=>t.title==='Despertarse a la hora').length")==1)
# de noche, sin abrir la app
tst({'edit':'tasks/t1','props':{'Hecha':{'checkbox':True},'Hecha el':{'date':{'start':time.strftime('%Y-%m-%dT%H:%M:%S.000Z',time.gmtime())}}}}); ok('tarea nocturna',http('/api/cron')[0]==204); http('/api/cron')
ok('crea la siguiente una sola vez',sum(1 for x in tst()['rows'] if x['tarea']=='Despertarse a la hora')==2 and rows()[ 'tasks/'+sp]['dia']==A.evaluate('addDays(today(),1)')); sync(A); sync(B); ok('y los dispositivos la reciben igual',A.evaluate("S.tasks.t1.spawn")==sp and A.evaluate('SY.pending().length')==0 and B.evaluate("all('tasks').filter(t=>t.title==='Despertarse a la hora').length")==2)
# cambio a mano en Notion
T=A.evaluate('addDays(today(),3)'); tst({'edit':'tasks/t6','props':{'Tarea':{'title':[{'type':'text','text':{'content':'Título desde Notion'}}]},'Día':{'date':{'start':T}}}}); sync(A); ok('título y día cambiados en Notion',A.evaluate("S.tasks.t6.title==='Título desde Notion'&&S.tasks.t6.when===addDays(today(),3)"))
# eliminar y deshacer
A.evaluate("tx('x',p=>p('tasks','t7',null))"); sync(A); sync(B); ok('eliminar llega al otro',B.evaluate('!S.tasks.t7')); A.evaluate('UI.toast.undo()'); sync(A); sync(B); ok('deshacer también',B.evaluate("S.tasks.t7&&S.tasks.t7.title")=='Sin móvil 30 min antes de dormir'); ok('sin filas dobles',len(tst()['rows'])==len(rows()))
# proyecto a la papelera: sus tareas dejan de contar para el widget
A.evaluate("tx(null,p=>p('projects','p1',{trash:Date.now()}))"); sync(A); ok('proyecto en papelera oculta sus tareas',rows()['tasks/t3']['oculta']); A.evaluate("tx(null,p=>p('projects','p1',{trash:null}))"); sync(A); ok('y al restaurarlo vuelven',not rows()['tasks/t3']['oculta'])
# Notion caído
tst({'down':True}); A.evaluate("S.tasks.z1=newTask({id:'z1',title:'Sin red 🏔️ '+'ñ'.repeat(3000),notes:'a\\n\\nb'});touch();commit()"); A.evaluate('SY.run()'); A.wait_for_function('!SY.st.busy',timeout=90000); ok('avisa y no pierde nada',A.evaluate("!!SY.st.err&&!!S.tasks.z1")); tst({'down':False}); sync(A); sync(B); ok('se recupera solo',B.evaluate("canon(S.tasks.z1)")==A.evaluate("canon(S.tasks.z1)") and A.evaluate("SY.st.err")=='')
# fila escrita a mano
urllib.request.urlopen(urllib.request.Request('http://localhost:8124/_notion/v1/pages',method='POST',data=json.dumps({'properties':{'Tarea':{'title':[{'type':'text','text':{'content':'Escrita en Notion'}}]},'Día':{'date':{'start':A.evaluate('today()')}}}}).encode())); sync(A); sync(B)
ok('fila nueva de Notion entra en la app',B.evaluate("all('tasks').filter(t=>t.title==='Escrita en Notion'&&t.when===today()&&Array.isArray(t.tags)).length")==1); ok('y recibe su clave',sum(1 for x in tst()['rows'] if x['tarea']=='Escrita en Notion' and x['clave'])==1)
A.evaluate("UI.tab='ajustes';commit()"); A.wait_for_timeout(300); ok('ajustes lo cuenta',A.locator('.li',has_text='Sincronización').locator('small').inner_text()=='Al día'); A.locator('.li',has_text='Sincronización').scroll_into_view_if_needed(); A.wait_for_timeout(200); A.screenshot(path='/tmp/s3.png'); A.locator('.li',has_text='Sincronización').click(); A.wait_for_timeout(700); A.screenshot(path='/tmp/s4.png')
A.locator('.li',has_text='Cerrar sesión').click(); A.wait_for_timeout(700); ok('cerrar sesión conserva las tareas',A.evaluate("!SY.st.in&&all('tasks').length>5")); A.reload(); A.wait_for_timeout(900); ok('y no vuelve a preguntar',A.locator('.login').count()==0)
B.goto('http://localhost:8124/?nueva'); B.wait_for_timeout(900); ok('el + del widget abre la tarjeta',B.locator('#q-title').count()==1 and 'nueva' not in B.url)
for i in range(9): code=http('/api/session','POST',b'{"password":"x"}',{'x-trazo':'1','x-forwarded-for':'9.9.9.9'})[0]
ok('frena los intentos seguidos',code==429,code)
print(err); print('fallos:',fails); b.close(); pw.stop(); srv.terminate()
