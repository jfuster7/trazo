# Abrir y cerrar una tarea: la fila cambia de alto de forma continua, sin saltos ni filas dobles, aunque se interrumpa
from lib import *
import sys
a=App(); p=a.p; E=p.evaluate; t=p.wait_for_timeout
if len(sys.argv)>1: a.cdp.send('Emulation.setCPUThrottlingRate',{'rate':float(sys.argv[1])})
E("""window.rec=(ms)=>{window._r=[];const L=$('[data-page=hoy] .list'),t0=performance.now();let last=t0;const s=now=>{const n=$$('.row',L).filter(x=>x.dataset.id==='t3'),nx=$$('.row',L).find(x=>x.dataset.id==='t4');_r.push([+(now-last).toFixed(1),n.length,+n.reduce((q,x)=>q+x.getBoundingClientRect().height,0).toFixed(1),+(nx.getBoundingClientRect().top+$('[data-page=hoy] .scroll').scrollTop).toFixed(1)]);last=now;if(now-t0<ms)requestAnimationFrame(s)};requestAnimationFrame(s)}""")
def rep(n):
    r=E('_r'); y=[x[3] for x in r]; d=[abs(b-a) for a,b in zip(y,y[1:])]; f=sorted(x[0] for x in r[1:]); print(n,'filas a la vez',max(x[1] for x in r),'| recorrido',y[0],'→',y[-1],'| salto mayor',round(max(d),1),'| cuadro p95',f[int(len(f)*.95)],'máx',f[-1]); return r
x,y,w,h=a.row('Revisar planos'); E('rec(900)'); p.touchscreen.tap(x+150,y+20); t(1100); rep('abrir'); a.shot('o2')
E('rec(900)'); p.locator('.row.open .ok').click(); t(1100); rep('cerrar')
E('rec(1300)'); x,y,w,h=a.row('Revisar planos'); p.touchscreen.tap(x+150,y+20); t(140); a.shot('o1'); E('closeTask()'); t(140); a.shot('o3'); E("openTask('t3')"); t(160); E('closeTask()'); t(1200); r=rep('interrumpido'); print(E("$$('[data-page=hoy] .row').filter(n=>n.style.overflow||n.style.clipPath||n.inert).length"),'filas a medias',a.err); a.close()
