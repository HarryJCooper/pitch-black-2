"""Does Safari's engine remember where every volume is heading?   python tests/safari/run.py [ENGINE FOLDER]
Needs Linux with webkit2gtk-driver and xvfb. Memory is tidied all the time while it runs. A new sound has nowhere it was heading, so some 70 are right; a forgetful engine has thousands. Chrome doesn't show this fault."""
import subprocess,sys,time,json,urllib.request,os,http.server,threading
here=os.path.dirname(os.path.abspath(__file__));root=sys.argv[1] if len(sys.argv)>1 else os.path.join(here,'../..');secs='6'
T={'.js':'text/javascript','.wasm':'application/wasm'}
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s):
        p=s.path.split('?')[0]
        try:b=open(os.path.join(here,'page.html') if p=='/' else root+os.path.normpath(p),'rb').read()
        except OSError:s.send_response(404);s.end_headers();return
        s.send_response(200);s.send_header('content-type','text/html' if p=='/' else T.get(os.path.splitext(p)[1],'application/octet-stream'));s.end_headers();s.wfile.write(b)
    def log_message(s,*a):pass
h=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=h.serve_forever,daemon=True).start()
dp=str(9500+os.getpid()%400);disp=':'+str(100+os.getpid()%400)
env={**os.environ,'DISPLAY':disp,'no_proxy':'127.0.0.1','LIBGL_ALWAYS_SOFTWARE':'1'}
env['JSC_collectContinuously']='1'
X=subprocess.Popen(['Xvfb',disp,'-screen','0','800x600x24'],stderr=subprocess.DEVNULL);time.sleep(1)
D=subprocess.Popen(['WebKitWebDriver','--port='+dp],env=env);time.sleep(1)
def r(m,p,b=None):
    q=urllib.request.Request('http://127.0.0.1:'+dp+p,method=m,data=None if b is None else json.dumps(b).encode(),headers={'content-type':'application/json'})
    try:return json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(q,timeout=100))['value']
    except urllib.error.HTTPError as e:print(e.read()[:600]);raise
try:
    s=r('POST','/session',{'capabilities':{'alwaysMatch':{'webkitgtk:browserOptions':{'binary':'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser','args':['--automation','--autoplay-policy=allow']}}}})['sessionId'];b='/session/'+s
    r('POST',b+'/timeouts',{'script':95000});r('POST',b+'/url',{'url':'http://127.0.0.1:%d/'%h.server_port})
    o=r('POST',b+'/execute/async',{'script':'const f=arguments[1];go(arguments[0]).then(f,e=>f("ERR "+e+e.stack))','args':[float(secs)]});print(o);ok=isinstance(o,dict) and o['calls']>1e4 and o['jumps']<200;print('ok' if ok else 'volumes are forgotten, or the page failed')
    r('DELETE',b)
finally:D.terminate();X.terminate()
sys.exit(0 if ok else 1)
