# Crear una tarea: nada aparece en un sitio para corregirse después. Se mide cada cuadro
from lib import *
bad=0
def ok(n,c,x=''):
    global bad; bad+=not c; print('OK' if c else 'FALLO',n,x)
REC="""window.rec=ms=>{window._r=[];const t0=performance.now(),P=$('[data-page=hoy]'),g=e=>e?e.getBoundingClientRect().top:null;const s=()=>{const now=performance.now()-t0,n=$$('.row',P).find(x=>/ZZZ/.test(x.innerText)),L=$$('.row',P).filter(x=>!/ZZZ/.test(x.innerText));_r.push([now,g($('.tcard')),g(n),g(L[0]),g(L[L.length-1]),g($('.week',P))]);if(now<ms)requestAnimationFrame(s)};requestAnimationFrame(s)}"""
def path(r,k):
    y=[x[k] for x in r if x[k] is not None]
    if len(y)<2: return 0,0,0
    d=[b-a for a,b in zip(y,y[1:])]; up=sum(x for x in d if x<0); dn=sum(x for x in d if x>0); return y[-1]-y[0],min(-up,dn),max(y)-min(y)
for h,seed in ((852,True),(667,True),(852,False)):
    for text,first in (('ZZZ una cosa',True),('ZZZ cenar esta noche',False)):
        a=App(h=h,seed=seed); p=a.p; E=p.evaluate; t=p.wait_for_timeout; E(REC); n=f'{h} {"con" if seed else "sin"} tareas · {text[4:]}'
        E("rec(1100);openQuick({})"); t(1200); r=E('_r')
        ok(n+': la tarjeta sale en su sitio definitivo',path(r,1)[2]<1,path(r,1)); ok(n+': la lista se aparta sin rebote',all(path(r,k)[1]<1.2 for k in (3,4,5)),[path(r,k) for k in (3,4,5)])
        settled=next((x[0] for x in r if r[-1][3] is None or abs(x[3]-r[-1][3])<2),0) if seed else 0; ok(n+': asentada pronto',settled<520,round(settled))
        p.keyboard.type(text); t(500); E("rec(1100);$('.send').click()"); t(1200); r=E('_r'); f=path(r,2)
        if first: ok(n+': la tarea nace donde se queda',f[2]<1.2,f)
        ok(n+': al guardar no rebota nada',all(path(r,k)[1]<1.2 for k in (2,3,4,5)),[path(r,k) for k in (2,3,4,5)]); ok(n+': todo limpio',E("!$('[data-page=hoy] .list').style.paddingTop&&!$('[data-page=hoy] .wrap').style.minHeight") and not [x for x in a.err if '404' not in x],a.err); a.close()
# con el teclado que recuerda el móvil: la tarjeta queda pegada a su hueco, no pisa nada y nada asoma a medias por arriba
GAP="""(()=>{const P=$('[data-page=hoy]'),c=$('.tbg').getBoundingClientRect(),L=[...$$('.wrap > :not(.main)',P),...$$('.main > .seg, .list .row, .list .g-head, .list .empty',P)].map(e=>[e.className,e.getBoundingClientRect()]).filter(([,r])=>r.height), top=[...$$('.wrap > :not(.main)',P),...$$('.main > .seg, .list .row',P)].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>0&&r.bottom<=ST+2&&+getComputedStyle(e).opacity>.02}).map(e=>e.className);
return {over:L.filter(([,r])=>r.bottom>c.top+1&&r.top<c.bottom-1).map(x=>x[0]),cut:top.concat(L.filter(([,r])=>r.top<ST-10&&r.bottom>ST+2).map(x=>x[0])),gap:c.top-Math.max(...L.filter(([,r])=>r.bottom<=c.top+1).map(([,r])=>r.bottom)),low:c.bottom}})()"""
for w,h,st in ((430,932,59),(393,852,59),(375,667,20)):
    for kb in (300,346,402,440):
        for n in (0,1,9):
            a=App(w=w,h=h,seed=n==9,dark=True,init=f"localStorage.setItem('trazo:kb',{kb});window.ST={st}"); p=a.p; E=p.evaluate; p.add_style_tag(content=f":root, body, #app, #app * {{ --st: {st}px !important }}"); p.wait_for_timeout(60)
            if n==1: E("tx(null,q=>q('tasks','a',newTask({id:'a',title:'Una',when:today()})))"); p.wait_for_timeout(120)
            E('openQuick({})'); p.wait_for_timeout(750); g=E(GAP); p.keyboard.type('ZZZ revisar planos mañana 9:30 #obra cada lunes'); p.wait_for_timeout(700); g2=E(GAP)
            ok(f'{w}x{h} teclado {kb}, {n} tareas: sin pisar ni cortar',not g['over'] and not g['cut'] and not g2['over'] and not g2['cut'] and 8<g['gap']<40,(g,g2))
            if h==932 and kb<=402: ok('  lo de arriba no se mueve ni se va',E("[$('[data-page=hoy] .scroll').scrollTop,$$('[data-off]').length]")==[0,0]); p.keyboard.type(' y además una segunda línea bastante más larga que ya no cabe en el título de la tarjeta de ninguna manera posible'); p.wait_for_timeout(500); g3=E(GAP); ok('  ni aunque se escriba mucho',E("$('[data-page=hoy] .scroll').scrollTop")==0 and not g3['over'] and g3['low']<=h-kb+1,g3); a.shot(f'k{n}')
            E("closeCard()"); p.wait_for_timeout(700); ok('  y al cerrar vuelve arriba',E("$('[data-page=hoy] .scroll').scrollTop")==0 and not E("$('[data-page=hoy] .wrap').style.minHeight||$$('[data-off]').length")); a.close()
print('fallos:',bad)
