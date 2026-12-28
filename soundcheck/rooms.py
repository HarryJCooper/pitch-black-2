"""Room by room for the stealth version: a few seconds in each, some steps, one tongue click, and what comes back.
  for i in 0..11: TOUR=1 node stealth/tests/record.js DIR/tI.wav I      then  python3 soundcheck/rooms.py DIR"""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from spaces import *
def rooms(D):
    P=[]
    for f in sorted(Path(D).glob('t*.wav'),key=lambda p:int(p.stem[1:])):
        x=load(f)
        for r in json.loads(f.with_suffix('.json').read_text()):
            if 'title' not in r:continue
            y=x[int(r['start']*SR):int((r['start']+r['len'])*SR)];p=Place(r['title'],f,dur=len(y)/SR);b=p.b=Bands(y);e=db(b.m);k=min(320,b.n-60);c=k+int(np.argmax(b.loud[k:k+50]))
            p.click=c;bed=np.percentile(e[8:58],50,axis=0);tail=[]
            for w in WB:                          # follow the click down until the background covers it
                z=db(b.m[c:,w].sum(1));last=z[-260:-60];fl=max(np.percentile(last,65),db(b.m[8:58][:,w].sum(1).mean(keepdims=True))[0]);g=np.convolve(np.pad(z,3,mode='edge'),np.ones(7)/7,'valid');end=np.flatnonzero(g<fl+6);end=end[0] if len(end) else min(len(g),300)
                a=np.flatnonzero(g<g[0]-6);a=max(a[0]+2,8) if len(a) else 8
                if z[0]-fl<18:tail.append(np.nan);continue      # the background hides it
                if end-a<8:tail.append(.2 if end<18 else np.nan);continue
                s=np.polyfit(np.arange(a,end)/FPS,z[a:end],1)[0];tail.append(float(np.clip(-60/min(s,-1.5),.1,40)))
            p.tail=np.array(tail);p.back=np.array([b.loud[min(b.n-1,c+int(t*FPS))]-b.loud[c] for t in(.1,.3,.8,2)]);p.bed=bed;p.after=np.percentile(e[c+8:c+120],50,axis=0);p.steps=np.percentile(e[70:270],80,axis=0);P.append(p)
    return P
def apart(a,b):
    """Steps an ear can just tell. Echo length, how strongly it comes back, the background, and your own steps."""
    r=lambda v:float(np.sqrt(np.nanmean(v**2))) if np.isfinite(v).any() else 0
    return np.sqrt(r(np.log(a.tail/b.tail)/np.log(1.25))**2*.6+r((a.back-b.back)/3)**2+r((a.bed-b.bed)/3)**2+r((a.steps-b.steps)/3)**2)
if __name__=='__main__':
    P=rooms(sys.argv[1]);G={}
    for p in P:i,n=p.name.split('.');G.setdefault(i,[]).append(p);print(f"{p.name:14} rings {'/'.join('-' if not np.isfinite(t) else f'{t:.1f}' for t in p.tail):14} s  after 0.3 s {p.back[1]:4.0f} dB  after 2 s {p.back[3]:4.0f} dB  background {db((10**(p.bed/10)*AW).sum()):4.0f}")
    q=sorted(((apart(a,b),a.name,b.name) for g in G.values() for i,a in enumerate(g) for b in g[i+1:]));print('\nWithin one place, closest first (under 3 is easily confused)')
    for d,a,b in q[:18]:print(f'{d:5.1f}  {a}  {b}')
    q=sorted(((apart(a,b),a.name,b.name) for i,a in enumerate(P) for b in P[i+1:] if a.name.split('.')[0]!=b.name.split('.')[0]));print('\nAcross places')
    for d,a,b in q[:12]:print(f'{d:5.1f}  {a}  {b}')
    json.dump([dict(name=p.name,tail=[None if not np.isfinite(t) else round(float(t),2) for t in p.tail]) for p in P],open(Path(sys.argv[1])/'rooms.json','w'))
