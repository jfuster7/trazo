import subprocess,time
from lib import *
O=ROOT
pw=sync_playwright().start(); b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
srv=subprocess.Popen(['python3','-m','http.server','8123','-d',O],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
ok=lambda n,c,x='':print(('OK  ' if c else 'FALLO ')+n,x if not c else '')
c=b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,is_mobile=True,has_touch=True,locale='es-ES',timezone_id='Europe/Zurich',accept_downloads=True); p=c.new_page(); err=[]; p.on('pageerror',lambda e:err.append(str(e))); bad=[]; p.on('requestfailed',lambda r:bad.append(r.url) if '/api/' not in r.url else None); p.on('request',lambda r: None if 'localhost' in r.url or r.url.startswith('blob') else bad.append('EXT '+r.url))
t=p.wait_for_timeout; E=p.evaluate
p.goto('http://localhost:8123/'); t(1500); p.screenshot(path='/tmp/x1.png'); ok('letra redondeada',E("getComputedStyle(document.body).fontFamily.startsWith('ui-rounded')"))
p.locator('.fab').click(); t(500); p.locator('.menu button').first.click(); t(400); p.keyboard.type('Comprar turrón mañana a las 18'); p.keyboard.press('Enter'); p.reload(); t(900); ok('guarda aunque se recargue al instante',E("Object.values(S.tasks).some(t=>t.title==='Comprar turrón'&&t.time==='18:00')"))
bk=json.dumps({'app':'trazo','tasks':{'a1':{'id':'a1','title':'Desde el artefacto','when':E('today()'),'ord':1}},'projects':{'p9':{'id':'p9','title':'Proyecto X','emoji':':tram','ord':1}},'areas':{},'settings':{'name':'Juanjo','slots':True}}); open('/tmp/bk.json','w').write(bk)
E("push('backup')"); t(900); p.set_input_files('#imp','/tmp/bk.json'); t(800); ok('recupera copia y ajustes',E("S.tasks.a1.title==='Desde el artefacto'&&S.projects.p9.emoji===':tram'&&S.settings.name==='Juanjo'"))
with p.expect_download(timeout=5000) as d: p.locator('.li',has_text='Guardar en un archivo').click()
j=json.load(open(d.value.path())); ok('descarga la copia',j['app']=='trazo' and 'a1' in j['tasks'],d.value.suggested_filename); print(d.value.suggested_filename)
t(500); srv.terminate(); time.sleep(.5); p.reload(); t(1500); ok('abre sin conexión',E("S.tasks.a1.title")=='Desde el artefacto'); p.screenshot(path='/tmp/x2.png'); print(err,bad[:5]); b.close(); pw.stop()
