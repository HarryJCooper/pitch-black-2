"""Is a click and the room's answer ever heard as two sounds?   python3 soundcheck/clicks.py OUT   (OUT is what clicks.cjs wrote)
  python3 soundcheck/clicks.py --test   made-up echoes with known answers
An answer melts into the click when it comes within a few thousandths of a second, or is well under it, or is lost in the room's own ring.
It is a second sound when it stands up by itself: a dip, then a rise, later and louder than the ear lets go by.
How loud a late click may be before it is heard apart: level at 5 ms, 10 dB under at 20, 20 under at 50, 30 under from 100 on (after Litovsky and others 1999, JASA 106, 1633, for clicks; held against the version Harry called "a bad delay effect", which fails, and the one Harry chose, which passes).
Also: anything over full level, a brrr (flutter.py), and the background being turned down after a click."""
import sys,json
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt,find_peaks
from scipy.ndimage import minimum_filter1d
sys.path.insert(0,str(Path(__file__).parent))
import flutter
SR=48000;SOS=butter(4,[500,10000],'band',fs=SR,output='sos');W=np.hanning(int(.002*SR)+2)[1:-1];W/=W.sum();HOP=12
LAGS,ALLOW=[0,5,20,50,100],[0,0,-10,-20,-30]
RISE=7   # dB clear of nearly everything within 30 ms. At 7, none of 240 made-up smooth rings is taken for an echo, and 94 in 100 copies 5 dB under the click are found
def second(x,t0):
    """The echo that stands up most: (dB over what the ear lets by, its delay in ms, its level under the click). Under 0 it is one sound."""
    y=sosfilt(SOS,x,axis=0);e=np.convolve((y**2).sum(1),W,'same')[::HOP];ms=HOP/SR*1000;a=int(t0*SR/HOP)
    k=max(0,a-int(4/ms));top=k+int(np.argmax(e[k:k+int(14/ms)]));E=10*np.log10(e/e[top]+1e-9);best=(-99.,0.,-99.)
    P,_=find_peaks(E[top:],prominence=RISE)
    for p in P:
        lag=p*ms
        if lag<5 or lag>600:continue
        # everything within 30 ms, but not the click itself nor the peak. In a room that rings, a pure click's ring goes up and down by itself, and an echo has to stand clear of that
        i=np.arange(max(int(4/ms),p-int(30/ms)),p+int(30/ms));near=E[top+i[abs(i-p)>4/ms]];far=np.percentile(near,85)
        if E[top+p]-far<RISE:continue
        over=E[top+p]-np.interp(lag,LAGS,ALLOW)
        if over>best[0]:best=(float(over),float(lag),float(E[top+p]))
    return best
def load(f):return np.fromfile(f,np.float32).reshape(-1,2)
def report(out,quiet=False):
    J=json.loads((Path(out)/'clicks.json').read_text());bad=[];loud=[];brr=[];dip=0;S={}
    for r in J:
        x=load(Path(out)/f"{r['i']}.f32");s=second(x,r['t0']);S.setdefault(r['whose'],[]).append(s[0]);pk=float(abs(x).max())
        if s[0]>0:bad.append((s,r))
        if pk>1:loud.append((pk,r))
        f=flutter.click(x)
        if f and f[1]>flutter.CLICK and f[2]>flutter.CLEAR:brr.append((f,r))
        dip=min(dip,r['dip']);r['peak']=pk
    if not quiet:
        for s,r in sorted(bad,key=lambda b:-b[0][0])[:14]:print(f"  TWO SOUNDS  {r['name'][:46]:46} {r['whose']:6} the second {s[1]:.0f} ms later, {-s[2]:.0f} dB under the click, {s[0]:.0f} dB too much")
        for p,r in sorted(loud,key=lambda b:-b[0])[:6]:print(f"  TOO LOUD    {r['name'][:46]:46} {r['whose']:6} peak {20*np.log10(p):+.1f} dB")
        for f,r in sorted(brr,key=lambda b:-b[0][1])[:8]:print(f"  BRRR        {r['name'][:46]:46} {r['whose']:6} every {f[0]:.1f} ms, comb {f[1]:.2f}")
    print(f"{len(J)} clicks: {len(bad)} heard as two sounds, {len(brr)} with a brrr, {len(loud)} over full level (loudest {20*np.log10(max(r['peak'] for r in J)):+.1f} dB), background turned down by at most {-dip:.1f} dB")
    print('  '+', '.join(f"{k}: {len(v)} clicks, {sum(a>0 for a in v)} as two" for k,v in S.items()));return not(bad or loud or brr or dip<-3)
def test():
    rng=np.random.default_rng(3);n=int(1.2*SR);t=np.arange(int(.004*SR))/SR;c=np.sin(2*np.pi*3000*t)*np.exp(-t*1200)
    slow=np.sin(2*np.pi*1800*np.arange(960)/SR)*np.exp(-np.arange(960)/SR*560)
    def make(echo=(),ring=None,spread=0,c=c):
        x=np.zeros((n,2));a=int(.2*SR);x[a:a+len(c)]+=c[:,None]
        for ms,db in echo:
            b=a+int(ms*SR/1000);d=c
            if spread:d=np.convolve(c,rng.standard_normal(int(spread*SR/1000))*np.exp(-np.arange(int(spread*SR/1000))/(spread*SR/3000)));d*=np.sqrt((c**2).sum()/(d**2).sum())
            x[b:b+len(d)]+=d[:,None]*10**(db/20)
        if ring:
            m=n-a-240;q=np.array([np.convolve(rng.standard_normal(m),c)[:m] for _ in(0,1)]).T/np.sqrt((c**2).sum());x[a+240:]+=q*np.exp(-6.9*np.arange(m)/SR/ring[0])[:,None]*10**(ring[1]/20)
        return x
    ok=True
    for name,x,want in [('click alone',make(),0),('copy 2 ms later, 3 dB under',make([(2,-3)]),0),('copy 30 ms later, 3 dB under',make([(30,-3)]),1),('copy 60 ms later, 10 dB under',make([(60,-10)]),1),('copy 30 ms later, 25 dB under',make([(30,-25)]),0),('copy 120 ms later, 15 dB under',make([(120,-15)]),1),
        ('spread answer 9 ms later, 9 dB under',make([(9,-9)],spread=8),0),('smooth ring of a hall',make(ring=(1.5,-32)),0),('smooth ring of a hall, a beginner\'s duller click',make(ring=(1.5,-26),c=slow),0),('the same, a small hard room',make(ring=(.6,-20),c=slow),0),('the same with a copy at 60 ms, 6 dB under',make([(60,-6)],ring=(1.5,-26),c=slow),1),('copy at 40 ms, 6 dB under, in a hall',make([(40,-6)],ring=(1.5,-32)),1),('copy at 40 ms lost in a loud ring',make([(40,-18)],ring=(1.5,-20)),0)]:
        s=second(x,.2);got=int(s[0]>0);ok&=got==want;print('ok  ' if got==want else 'FAIL',name,[round(v,1) for v in s])
    return ok
if __name__=='__main__':sys.exit(0 if (test() if sys.argv[1]=='--test' else all([report(o) for o in sys.argv[1:]])) else 1)
