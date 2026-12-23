import sys,os,json,re
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # raíz del repositorio
def route(r):
    u=r.request.url
    if u.startswith('http://trazo.test/'):
        p=u.split('trazo.test/')[1].split('?')[0] or 'index.html'
        f=os.path.join(ROOT,p)
        return r.fulfill(path=f) if os.path.exists(f) else r.fulfill(status=404)
    return r.abort()
class App:
    def __init__(s,w=393,h=852,dark=False,seed=True,init='',touch=True):
        s.pw=sync_playwright().start()
        s.b=s.pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        s.c=s.b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=touch,has_touch=touch,color_scheme='dark' if dark else 'light',locale='es-ES',timezone_id='Europe/Zurich')
        s.c.route('**/*',route); s.p=s.c.new_page(); s.err=[]
        s.p.on('pageerror',lambda e:s.err.append(str(e)+(e.stack or '')[:600])); s.p.on('console',lambda m:s.err.append(m.text) if m.type=='error' else None)
        if init: s.p.add_init_script(init)
        s.p.goto('http://trazo.test/index.html'); s.p.wait_for_timeout(500)
        if seed: s.p.evaluate(open(ROOT+'/tests/seed.js').read()); s.p.wait_for_timeout(700)
        s.cdp=s.c.new_cdp_session(s.p)
    def touch(s,t,x=0,y=0): s.cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if t=='touchEnd' else [{'x':x,'y':y}]})
    def drag(s,pts,hold=0,step=14,end=True,settle=0):
        x,y=pts[0]; s.touch('touchStart',x,y)
        if hold: s.p.wait_for_timeout(hold)
        for (a,b) in pts[1:]:
            n=max(2,int((abs(a-x)+abs(b-y))/step))
            for i in range(1,n+1): s.touch('touchMove',x+(a-x)*i/n,y+(b-y)*i/n); s.p.wait_for_timeout(8)
            x,y=a,b
        if settle: s.p.wait_for_timeout(settle)
        if end: s.touch('touchEnd')
    def box(s,sel,n=0): return s.p.locator(sel).nth(n).bounding_box()
    def row(s,txt): 
        b=s.p.locator('.page:not([hidden]) .row',has_text=txt).last.bounding_box(); return b['x'],b['y'],b['width'],b['height']
    def shot(s,n): s.p.screenshot(path=f'/tmp/{n}.png')
    def close(s): s.b.close(); s.pw.stop()
