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
        ok(n+': al guardar no rebota nada',all(path(r,k)[1]<1.2 for k in (2,3,4,5)),[path(r,k) for k in (2,3,4,5)]); ok(n+': todo limpio',E("!$('[data-page=hoy] .list').style.paddingTop&&!$('[data-page=hoy] .wrap').style.paddingBottom") and not [x for x in a.err if '404' not in x],a.err); a.close()
print('fallos:',bad)
