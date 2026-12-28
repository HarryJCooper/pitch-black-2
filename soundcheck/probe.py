"""Reads what probe-main.cjs recorded: in each room, how long your own steps ring and how loud the echo is once the step is over."""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from spaces import *
def read(o):
    R=json.loads(Path(o+'.json').read_text());X={}
    for r in R:
        k=r['part']
        if k not in X:X[k]=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar','48000','-ac','2','-i',f'{o}.{k}','-f','f32le','-ar',str(SR),'-'],capture_output=True).stdout,np.float32).reshape(-1,2)
        i=int((r['at'][0]-.4)*SR);b=Bands(X[k][i:int((r['at'][-1]+1.75)*SR)]);on=b.loud;pk=np.array([int((t-r['at'][0]+.4)*FPS) for t in r['at']]);E=[];T=[]
        for q in pk:
            q=max(0,q-10);j=q+int(np.argmax(on[q:q+40]));e=on[j:j+158];E.append(np.median(e[42:52])-e[0]);g=np.flatnonzero(e[42:]<max(on.min()+4,-70));z=42+(g[0] if len(g) else len(e)-42)
            if z-42>8:T.append(-60/min(-1.5,np.polyfit(np.arange(42,z)/FPS,e[42:z],1)[0]))
        r['echo']=round(float(np.median(E)),1);r['rings']=round(float(np.median(T)),2) if len(T)>1 else None
    return R
if __name__=='__main__':
    R=read(sys.argv[1]);R.sort(key=lambda r:-r['room'][0])
    for r in R:print(f"{r['name'][:30]:31}{r['file'][:14]:15} {'simulated world                     ' if r.get('place') else f"set to ring {r['room'][0]:4.2f} s at {r['room'][1]:.2f}, step share {r['wet']:.2f}"} | heard {str(r['rings']):>5} s, echo {r['echo']:5.0f} dB under the step")
