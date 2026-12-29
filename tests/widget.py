# Widget: pedir clave, vincular desde la web, leer, marcar, deshacer y desvincular
import subprocess,time,urllib.request
from lib import *
U='http://localhost:8125'; PASS='contraseña de prueba'
srv=subprocess.Popen(['node',ROOT+'/tests/dev.mjs','8125'],stdout=subprocess.DEVNULL); time.sleep(1.5); fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
def req(path,m='GET',d=None,k=None,h={}):
    r=urllib.request.Request(U+path,method=m,data=json.dumps(d).encode() if d is not None else None,headers={**h,**({'authorization':'Bearer '+k} if k else {})})
    try: x=urllib.request.urlopen(r); return x.status,json.loads(x.read())
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b'{}')
rows=lambda: req('/_test','POST',{})[1]['rows']
_,a=req('/api/widget?nuevo=1'); K=a['id']+'.'+a['clave']; _,z=req('/api/widget?nuevo=1'); Z=z['id']+'.'+z['clave']
ok('cada clave es distinta',a['id']!=z['id'] and a['clave']!=z['clave'] and re.fullmatch(r'[a-z2-7]{16}\d{4}',a['id']))
ok('sin permiso no enseña tareas, y no es un error',req('/api/widget',k=K)==(200,{'vinculado':False}))
ok('clave falsa: que pida otra',req('/api/widget',k=a['id']+'.'+z['clave'])==(200,{'vinculado':False,'nuevo':True}) and req('/api/widget')[1]['nuevo'])
ok('no se puede vincular sin sesión',req('/api/vinculo','POST',{'id':a['id']},h={'x-trazo':'1'})[0]==401)
pw=sync_playwright().start(); b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='es-ES',timezone_id='Europe/Zurich'); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e))); E=p.evaluate; t=p.wait_for_timeout
def sync(): E('SY.run()'); p.wait_for_function('!SY.st.busy',timeout=60000); t(150)
# sin sesión: primero la contraseña, después la pregunta
p.goto(U+'/?vincular='+a['id']); p.locator('#pw').fill(PASS); ok('la dirección queda limpia','vincular' not in p.url); p.locator('.login .pillb').click(); p.wait_for_function('SY.st.at>0')
B=p.locator('.li',has_text='Vincular widget'); B.wait_for(); t(500); ok('enseña el mismo código',p.locator('.note b').inner_text()==a['id'][-4:]); p.screenshot(path='/tmp/v1.png')
ok('nada se vincula solo',req('/api/widget',k=K)[1]=={'vinculado':False})
B.click(); p.locator('.li',has_text='Hecho').wait_for(); p.screenshot(path='/tmp/v2.png'); p.locator('.li',has_text='Hecho').click(); t(3100)
ok('vinculado',req('/api/widget',k=K)[1]['vinculado'] is True); ok('sólo ése',req('/api/widget',k=Z)[1]=={'vinculado':False})
E("""tx(null,q=>{const T=today(),n=(id,o)=>q('tasks',id,newTask({id,title:id,...o}));q('projects','p1',newProject({id:'p1',title:'Montaje'}));q('projects','p2',newProject({id:'p2',title:'Cerrado',done:Date.now()}));
n('hoy',{when:T,time:'12:30',slot:'pm',project:'p1'});n('atrasada',{when:addDays(T,-3)});n('limite',{due:T});n('manana',{when:addDays(T,1)});n('lejos',{when:addDays(T,30)});n('suelta',{});n('papelera',{when:T,trash:Date.now()});n('oculta',{when:T,project:'p2'});n('hecha',{when:T,done:Date.now()})})"""); sync()
R=req('/api/widget',k=K)[1]['tareas']; N={x['titulo']:x for x in R}; ok('las que tocan, y sólo ésas',sorted(N)==sorted(['hoy','atrasada','limite','manana','hecha']),sorted(N))
h=N['hoy']; ok('con sus datos',h['hora']=='12:30' and h['momento']=='Tarde' and h['proyecto']=='Montaje' and h['dia']==E('today()') and h['hecha']==0 and N['hecha']['hecha']>1,h)
# marcar
now=int(time.time()*1000); ok('marcar',req('/api/widget','POST',{'id':h['id'],'hecha':True,'a':now},k=K)==(200,{'vinculado':True}))
x={y['titulo']:y for y in req('/api/widget',k=K)[1]['tareas']}['hoy']; ok('queda hecha, con la hora del toque',x['hecha']==now,(x['hecha'],now)); sync(); ok('y Trazo la recoge',E("!!S.tasks.hoy.done"))
req('/api/widget','POST',{'id':h['id'],'hecha':False,'a':now},k=K); sync(); ok('deshacer',not E("!!S.tasks.hoy.done") and {y['titulo']:y for y in req('/api/widget',k=K)[1]['tareas']}['hoy']['hecha']==0)
# seguridad
ok('sin permiso no marca',req('/api/widget','POST',{'id':h['id'],'hecha':True,'a':now},k=Z)[0]==401 and req('/api/widget','POST',{'id':h['id'],'hecha':True},k=None)[0]==401)
w=[r for r in rows() if r['clave'].startswith('widget/')]; pr=[r for r in rows() if r['clave']=='projects/p1'][0]
ok('no toca lo que no es una tarea',all(req('/api/widget','POST',{'id':r['id'].replace('-',''),'hecha':True},k=K)[0]==400 for r in [w[0],pr])); ok('ni acepta datos raros',req('/api/widget','POST',{'id':'../x','hecha':True},k=K)[0]==400 and req('/api/widget','POST',{'id':h['id'],'hecha':'si'},k=K)[0]==400)
ok('la clave no se guarda en Notion',len(w)==1 and a['clave'] not in json.dumps(rows())); ok('la fila del widget no es una tarea',E("all('tasks').length")==9 and E('SY.pending().length')==0,E("all('tasks').length"))
# volver a abrir el enlace con la sesión ya abierta
p.goto(U+'/?vincular='+a['id']); p.locator('.li',has_text='Vincular widget').click(); p.locator('.li',has_text='Hecho').click(); t(400); ok('vincular dos veces no duplica',len([r for r in rows() if r['clave'].startswith('widget/')])==1)
# desvincular
E("pickTab('ajustes')"); t(500); p.screenshot(path='/tmp/v3.png'); p.locator('.li',has_text='Widget').click(); p.locator('.li',has_text='Desvincular').wait_for(); t(400); p.screenshot(path='/tmp/v4.png'); p.locator('.li',has_text='Desvincular').click(); t(900)
ok('desvincular',req('/api/widget',k=K)[1]=={'vinculado':False} and not [r for r in rows() if r['clave'].startswith('widget/')])
p.locator('.li',has_text='Widget').click(); t(700); ok('sin widget, explica cómo',p.locator('.note',has_text='No hay ningún widget').count()==1)
print(err); print('fallos:',fails+len(err)); b.close(); pw.stop(); srv.terminate()
