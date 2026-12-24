# Sin conexión de verdad: abrir, crear y marcar sin red, y que todo llegue al volver
import subprocess,time,shutil,tempfile,urllib.request
from lib import *
PASS='contraseña de prueba'; SITE=tempfile.mkdtemp()+'/w'; shutil.copytree(ROOT,SITE,ignore=shutil.ignore_patterns('.git','__pycache__'))
srv=subprocess.Popen(['node',SITE+'/tests/dev.mjs','8124'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1.5)
rows=lambda:{r['tarea']:r for r in json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8124/_test',data=b'{}')).read())['rows']}
fails=0
def ok(n,c,x=''):
    global fails; fails+=not c; print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
pw=sync_playwright().start(); b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='es-ES',timezone_id='Europe/Zurich'); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e)))
E=p.evaluate; t=p.wait_for_timeout
p.goto('http://localhost:8124/'); p.locator('#pw').fill(PASS); p.locator('.login .pillb').click(); p.wait_for_function('SY.st.at>0'); E("tx(null,q=>q('tasks','a1',newTask({id:'a1',title:'Con red',when:today()})))"); t(2500); ok('sube con conexión','Con red' in rows())
p.wait_for_function('!!navigator.serviceWorker.controller'); t(500)
c.set_offline(True); p.reload(); t(1500); ok('abre sin conexión',E("S.tasks.a1.title")=='Con red'); ok('no pide la contraseña',p.locator('.login').count()==0)
p.locator('.fab').click(); t(400); p.locator('.menu button').first.click(); t(400); p.keyboard.type('Creada en el tren'); p.keyboard.press('Enter'); t(700); E("toggleDone('a1')"); t(500)
E("pickTab('ajustes')"); t(500); L=p.locator('.li',has_text='Sincronización').locator('small').inner_text(); ok('ajustes lo cuenta',L.startswith('Sin conexión') and 'por enviar' in L,L); p.locator('.li',has_text='Sincronización').scroll_into_view_if_needed(); p.screenshot(path='/tmp/off1.png')
p.reload(); t(1500); ok('sigue ahí al cerrar y abrir sin red',E("all('tasks').some(x=>x.title==='Creada en el tren')&&!!S.tasks.a1.done")); ok('aún no ha llegado','Creada en el tren' not in rows())
c.set_offline(False); t(6000); r=rows(); ok('al volver la red se envía solo','Creada en el tren' in r and r['Con red']['hecha'],list(r)); ok('nada pendiente',E('SY.pending().length')==0)
# versión nueva: se descarga entera y se aplica
s=open(SITE+'/index.html').read(); open(SITE+'/index.html','w').write(__import__('re').sub(r'content="1[.0-9]+"','content="9.9.9"',s)); subprocess.run(['node','stamp.mjs'],cwd=SITE,stdout=subprocess.DEVNULL)
V="document.querySelector('meta[name=version]').content"; p.goto('http://localhost:8124/'); t(4000); ok('al abrir pasa a la versión nueva',E(V)=='9.9.9',E(V)); ok('sin perder nada',E("all('tasks').length")==2)
ok('una sola versión guardada',E("caches.keys().then(k=>k.length)")==1); c.set_offline(True); p.goto('http://localhost:8124/?nueva=1'); t(1200); ok('y el + del widget abre sin red',p.locator('#q-title').count()==1)
print(err); print('fallos:',fails); b.close(); pw.stop(); srv.terminate()
