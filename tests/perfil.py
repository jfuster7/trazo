# Tu perfil, límites de la página, zonas vacías centradas e iconos
import re
from lib import *
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print(('OK  ' if c else 'FALLO ')+n,'' if c else x)
for w,h in ((430,932),(393,852),(320,568)):
    a=App(w=w,h=h); p=a.p; E=p.evaluate; t=p.wait_for_timeout
    E("UI.tab='ajustes';commit()"); E("editProfile()"); t(600)
    r=E("""(()=>{const q=s=>[...document.querySelectorAll('.pf '+s)].map(e=>e.getBoundingClientRect()),e=q('.pf-e'),c=q('.pf-c'),av=q('.ava')[0],me=q('#me')[0],o=q('.ok')[0],k=document.querySelector('.tcard').getBoundingClientRect(),m=r=>r.left+r.width/2,b=q('i').slice(0,6);
     return {col:Math.max(...e.map((x,i)=>Math.abs(m(x)-m(e[i%6]))),...c.map((x,i)=>Math.abs(m(x)-m(e[i]))),Math.abs(m(av)-m(e[0]))),n:[e.length,c.length],izq:[av.left-k.left,e[0].left-k.left],der:[k.right-me.right,k.right-e[5].right,k.right-o.right],nombre:Math.abs(me.left-e[1].left),huecos:[e[0].top-av.bottom,e[6].top-e[0].bottom,c[0].top-e[6].bottom,o.top-c[0].bottom],aire:[av.top-k.top,k.bottom-o.bottom]}})()""")
    ok(f'{w}: seis columnas a plomo',r['col']<.6 and r['n']==[12,6],r); ok(f'{w}: mismos márgenes y huecos',max(r['izq']+r['der']+r['aire'])-min(r['izq']+r['der']+r['aire'])<1 and max(r['huecos'])-min(r['huecos'])<1 and r['nombre']<1,r)
    p.locator('.pf-c.any').tap(); t(500); b=p.locator('.cp-h').bounding_box(); p.mouse.click(b['x']+b['width']*.5,b['y']+8); t(100); b=p.locator('.cp-a').bounding_box(); p.mouse.click(b['x']+b['width']*.8,b['y']+b['height']*.2); t(200)
    x=E("document.querySelector('.cp-f input').value"); ok(f'{w}: el selector da un color',x.startswith('#') and x not in ('#FFE45C',),x); p.screenshot(path=f'/tmp/cp{w}.png'); p.locator('.pop-x.ok').tap(); t(500)
    ok(f'{w}: el círculo queda elegido',E("document.querySelector('.pf-c.any').classList.contains('on')")); p.locator('.pf-e.more').tap(); t(1500); p.screenshot(path=f'/tmp/em{w}.png'); p.locator('.emos.all [data-e]').nth(30).tap(); t(600); p.screenshot(path=f'/tmp/pf{w}.png'); p.locator('.pf .ok').tap(); t(600)
    ok(f'{w}: se guarda',E("S.settings.avatarBg").upper()==x and E("!'🙂 😎'.includes(S.settings.avatar)"),E("S.settings"))
    # vacío centrado y sin desplazamiento de más
    for n,js in (('Hechas',"UI.tab='hoy';UI.seg='done';commit()"),('Buscar',"UI.seg='todo';push('search');document.activeElement.blur()")):
        E(js); t(900); d=E("(()=>{const pg=[...document.querySelectorAll('.page:not([hidden])')].pop(),e=pg.querySelector('.empty'),s=pg.querySelector('.scroll'),r=e.getBoundingClientRect(),n=document.querySelector('.fab').getBoundingClientRect().top,k=e.querySelector('.e-t').getBoundingClientRect(),y=(k.top+k.bottom)/2;return [y-(r.top+n)/2,s.scrollHeight-s.clientHeight]})()"); ok(f'{w}: «{n}» vacío centrado',(abs(d[0])<1.5 or w==320 and 0<d[0]<24) and d[1]<=0,d) # en el iPhone más pequeño el dibujo no cabe encima y el texto baja un poco
    a.touch('touchStart',200,200); [ (a.touch('touchMove',200,200+i*12),t(8)) for i in range(1,14) ]; y=E("[...document.querySelectorAll('.page:not([hidden])')].pop().querySelector('.wrap').getBoundingClientRect().top"); a.touch('touchEnd'); ok(f'{w}: tirar no mueve la página',abs(y-E("[...document.querySelectorAll('.page:not([hidden])')].pop().querySelector('.wrap').getBoundingClientRect().top"))<1)
    E("back()"); t(600); a.touch('touchStart',200,140); [ (a.touch('touchMove',200,140+i*12),t(8)) for i in range(1,16) ]; tr=E("document.querySelector('[data-page=hoy] .wrap').style.transform"); op=E("+document.querySelector('[data-page=hoy] .pull').style.opacity"); a.touch('touchEnd'); t(900); ok(f'{w}: tirar baja la página y enseña la lupa',tr and float(re.search(r', ?([\d.]+)px',tr)[1])>80 and op==1,(tr,op)); ok(f'{w}: y vuelve a su sitio',E("document.querySelector('[data-page=hoy] .wrap').style.transform")==''); ok(f'{w}: y abre la búsqueda',E("UI.stack.at(-1)?.type==='search'"))
    # pellizco
    a.cdp.send('Input.synthesizePinchGesture',{'x':150,'y':300,'scaleFactor':2,'gestureSourceType':'touch'}); t(300); ok(f'{w}: el pellizco no amplía',E("visualViewport.scale")==1,E("visualViewport.scale"))
    ok(f'{w}: sin errores',not [e for e in a.err if '404' not in e],a.err); a.close()
print('fallos:',bad)
