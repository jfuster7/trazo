# Avisos: activar, programar a su hora, cambiar, cancelar y abrir la tarea al tocarlos
import subprocess,time,urllib.request
from lib import *
U='http://localhost:8124'; PASS='contraseña de prueba'
srv=subprocess.Popen(['node',ROOT+'/tests/dev.mjs','8124'],stdout=subprocess.DEVNULL); time.sleep(1.5)
def post(p,o): return json.loads(urllib.request.urlopen(urllib.request.Request(U+p,data=json.dumps(o or {}).encode())).read())
av=lambda o=None: post('/_avisos',o); fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
# el navegador de pruebas no tiene servicio de avisos: se imita sólo la suscripción
FAKE="""(()=>{let cur=null,perm='default';const mk=async key=>{const k=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),p=await crypto.subtle.exportKey('raw',k.publicKey),b=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');const e='http://localhost:8124/_push/'+Math.random().toString(36).slice(2),j={endpoint:e,keys:{p256dh:b(p),auth:b(crypto.getRandomValues(new Uint8Array(16)))}};return{endpoint:e,options:{applicationServerKey:key.buffer},toJSON:()=>j,unsubscribe:async()=>{cur=null;return true}}};
window.__ask='granted';Object.defineProperty(Notification,'permission',{get:()=>perm});Notification.requestPermission=async()=>perm=window.__ask;window.__perm=p=>perm=p;
PushManager.prototype.getSubscription=async()=>cur;PushManager.prototype.subscribe=async o=>cur=await mk(o.applicationServerKey);})()"""
pw=sync_playwright().start(); b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='es-ES',timezone_id='Europe/Zurich'); c.add_init_script(FAKE); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e))); E=p.evaluate; t=p.wait_for_timeout
def sync(): E('SY.run()'); p.wait_for_function('!SY.st.busy',timeout=60000); t(150)
p.goto(U); p.locator('#pw').fill(PASS); p.locator('.login .pillb').click(); p.wait_for_function('SY.st.at>0'); p.wait_for_function('!!navigator.serviceWorker.controller'); E("S.settings.name='Juanjo'")
E("""(()=>{const d=new Date(Date.now()+2*36e5),w=iso(d),h=pad(d.getHours())+':'+pad(d.getMinutes());window.W=w;window.H=h;tx(null,q=>{q('projects','p1',newProject({id:'p1',title:'Montaje'}));q('tasks','a1',newTask({id:'a1',title:'Llamar al jefe de obra',when:w,time:h,slot:slotOf(h),project:'p1'}));q('tasks','a2',newTask({id:'a2',title:'Sin hora',when:w}))})})()"""); sync()
ok('sin activar no se programa nada',len(av()['cola'])==0)
E("pickTab('ajustes')"); t(500); L=p.locator('.li',has_text='Avisos'); ok('ajustes: desactivados',L.locator('small').inner_text()=='Desactivados'); L.click(); t(600); p.screenshot(path='/tmp/a1.png')
p.locator('.li',has_text='Activar los avisos').click(); p.wait_for_function('AV.on()'); t(900); ok('se activan',L.locator('small').inner_text()=='Activados'); p.screenshot(path='/tmp/a2.png')
q=av()['cola']; at=E("Date.parse(new Date(W+'T'+H).toISOString())"); ok('programa la que ya tenía hora, y sólo esa',len(q)==1 and q[0]['body']['at']==at and q[0]['body']['k']=='tasks/a1',q); ok('con su espera',abs(q[0]['opt']['delaySeconds']-(at/1000-time.time()))<5)
m1=q[0]['body']
# la fila del dispositivo no se cuela en la app ni estorba al widget
sync(); ok('la fila del dispositivo no es una tarea',E("all('tasks').length")==2 and E('SY.pending().length')==0)
# cambiar la hora desde la tarjeta
E("pickTab('hoy')"); t(400); E("openTask('a1')") if E('W===today()') else E("(push('project','p1'),openTask('a1'))"); t(500); E("pickWhen(['a1'])"); t(600); p.locator('.pop .rem').scroll_into_view_if_needed(); t(300); p.screenshot(path='/tmp/a3.png')
ok('la tarjeta ofrece cuándo avisar',p.locator('.rem [data-v]').count()==4 and p.locator('.rem .tb').count()==0); bx=p.locator('.rem [data-v="10"]').bounding_box(); p.touchscreen.tap(bx['x']+bx['width']/2,bx['y']+bx['height']/2); t(300); p.locator('.pop-x').click(); t(700); ok('se guarda',E('S.tasks.a1.rem')==10); p.screenshot(path='/tmp/a4.png'); E('closeTask()'); sync()
q=av()['cola']; ok('10 minutos antes',len(q)==2 and q[1]['body']['at']==at-600000,[x['body'] for x in q]); m2=q[1]['body']
n=len(av()['cola']); E("editTask('a1',{title:'Llamar a obra 🏗️'},true)"); sync(); ok('cambiar el título no programa otro',len(av()['cola'])==n)
ok('el aviso antiguo ya no suena',av({'entrega':m1})['r']=='cambió' and not av()['avisos'])
r=av({'entrega':m2}); ok('el nuevo sí',r['r']=='enviado' and len(r['avisos'])==1,r['r']); h=r['avisos'][0]['h']; ok('bien firmado y cifrado',h['authorization'].startswith('vapid t=') and h['content-encoding']=='aes128gcm' and h['ttl']=='43200' and 'obra' not in str(r['avisos'][0]['b']))
r=av({'entrega':m2}); ok('si la cola repite, no suena dos veces',r['r']=='nadie' and len(r['avisos'])==1)
# hecha, sin aviso, borrada
E("tx(null,q=>{q('tasks','a3',newTask({id:'a3',title:'Otra',when:W,time:H}));q('tasks','a4',newTask({id:'a4',title:'Callada',when:W,time:H,rem:-1}));q('tasks','a5',newTask({id:'a5',title:'Lejos',when:addDays(today(),8),time:'10:00'}))})"); sync(); q=av()['cola']; ok('sin aviso o lejanas no se encolan',len(q)==3 and q[2]['body']['k']=='tasks/a3',len(q)); m3=q[2]['body']
post('/_test',{'edit':'tasks/a3','props':{'Hecha':{'checkbox':True}}}); ok('marcada en el widget: no suena',av({'entrega':m3})['r']=='cambió' and len(av()['avisos'])==1)
post('/_test',{'edit':'tasks/a3','props':{'Hecha':{'checkbox':False}}}); E("tx(null,q=>q('tasks','a3',null))"); sync(); ok('borrada: no suena',av({'entrega':m3})['r']=='ya no')
# de viaje: manda la zona del móvil
n=len(av()['cola']); E("Intl.DateTimeFormat.prototype.resolvedOptions=(f=>function(){return{...f.call(this),timeZone:'Europe/Lisbon'}})(Intl.DateTimeFormat.prototype.resolvedOptions);0"); sync(); p.wait_for_function(f"JSON.parse(localStorage.getItem('trazo:avisos')).tz==='Europe/Lisbon'"); q=av()['cola']; ok('al cambiar de país se recalcula',len(q)==n+1 and q[-1]['body']['at']==at-600000+3600000,[x['body']['at']-at for x in q])
# fallos del servicio
av({'code':503}); m={**q[-1]['body']}; ok('si el servicio falla, se reintenta',av({'entrega':m})['r'].startswith('error')); av({'code':201}); ok('y sale al segundo intento',av({'entrega':m})['r']=='enviado')
# prueba
E("pickTab('ajustes')"); t(500); L.click(); t(500); p.locator('.li',has_text='aviso de prueba').click(); t(900); q=av()['cola']; ok('aviso de prueba en 15 s',q[-1]['body']['k'].startswith('prueba/') and 13<=q[-1]['opt']['delaySeconds']<=16); ok('llega',av({'entrega':q[-1]['body']})['r']=='enviado')
# recibirlo: el navegador muestra la notificación y al tocarla se abre la tarea
c.grant_permissions(['notifications'],origin=U); s=c.new_cdp_session(p); reg=[]; s.on('ServiceWorker.workerRegistrationUpdated',lambda e:reg.extend(e['registrations'])); s.send('ServiceWorker.enable'); t(500)
s.send('ServiceWorker.deliverPushMessage',{'origin':U,'registrationId':reg[0]['registrationId'],'data':json.dumps({'title':'Llamar a obra','body':'09:00 · Montaje','t':'a1','id':'x1'})}); t(800)
N=E("navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(L=>L.map(n=>[n.title,n.body,n.data.t]))"); ok('se ve la notificación',N==[['Llamar a obra','09:00 · Montaje','a1']],N)
E("caches.open('trazo-aviso').then(c=>c.put('/aviso',new Response(JSON.stringify({t:'a1',at:Date.now()})))).then(()=>navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{aviso:1}})))"); t(900); ok('al tocarla con la app abierta',E('UI.open')=='a1' and p.locator('.row.open').count()==1); p.screenshot(path='/tmp/a5.png')
p.goto(U+'/?t=a1'); t(1200); ok('y con la app cerrada',E('UI.open')=='a1' and 't=' not in p.url); E('closeTask()')
# baja y bloqueo
E("window.__perm('granted')"); E("pickTab('ajustes')"); t(500); L.click(); t(500); p.locator('.li',has_text='Desactivar').click(); t(900); ok('se desactiva',L.locator('small').inner_text()=='Desactivados' and not [x for x in post('/_test',{})['rows'] if x['clave'].startswith('push/')]); n=len(av()['cola']); E("editTask('a1',{time:'23:59',when:addDays(today(),1)},true)"); sync(); t(200); ok('y deja de programar',len(av()['cola'])==n)
E("window.__perm('default');window.__ask='denied'"); L.click(); t(500); p.locator('.li',has_text='Activar los avisos').click(); t(800); ok('si se deniega, explica cómo arreglarlo',p.locator('.note',has_text='bloqueados').count()==1); p.screenshot(path='/tmp/a6.png')
# seguridad
def code(path,m,d=b'{}',h={}):
    try: return urllib.request.urlopen(urllib.request.Request(U+path,method=m,data=d,headers=h)).status
    except urllib.error.HTTPError as e: return e.code
ok('sin sesión no se puede apuntar nadie',code('/api/push','POST',h={'x-trazo':'1'})==401 and code('/api/push','GET',None)==401)
print(err); print('fallos:',fails); b.close(); pw.stop(); srv.terminate()
