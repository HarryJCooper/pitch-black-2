"""Which looped file do the clicks that come back every 12 s come from, and is its join among them?
  python3 soundcheck/repeats.py RECORDING.wav EPISODE2_REPO      needs RECORDING.places.json beside it
A likeness of .4 or more names the file. A join over 9 is a tick, unless the file itself begins with a knock (air_gears, air_locks)."""
import sys,io,json,numpy as np,soundfile as sf;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import loops as L
from scipy.ndimage import median_filter,maximum_filter1d
from concurrent.futures import ProcessPoolExecutor
n=sys.argv[1].removesuffix('.wav');repo=sys.argv[2]
def prof(x):
    d=L.sharp(x);k=len(d)//48;q=d[:k*48].reshape(k,48).max(1);return np.log(np.clip(q/(median_filter(q,41)+2e-5),1,20))
F={}
for name,b,P in L.clips('ep2',repo):
    x,sr=sf.read(io.BytesIO(b),always_2d=True)
    if abs(len(x)/sr-12)<.01:
        p=prof(np.r_[x,x,x]);F[name]=p[12000:24000]
def one(q):
    x,_=sf.read(f'{n}.wav',start=int(q['start']*48000),stop=int(q['end']*48000),always_2d=True,dtype='float32');s=maximum_filter1d(prof(x),5);c=len(s)//12000
    if c<4:return q['name'],[]
    R=[]
    for i in range(0,max(1,c-5),2):
        m=np.median([s[j*12000:(j+1)*12000] for j in range(i,min(c,i+6))],0)
        pk=[(float(np.exp(m[t])),t) for t in np.flatnonzero((m==maximum_filter1d(m,200))&(m>np.log(7)))]
        R.append((len(pk),max(pk)[0] if pk else 0,m,pk,i))
    R.sort(key=lambda r:-r[1]);r=R[0];out=[]
    if not r[3]:return q['name'],[]
    fm=np.fft.rfft(r[2]-r[2].mean())
    for a,f in F.items():
        g=f-f.mean();c=np.fft.irfft(fm*np.conj(np.fft.rfft(g)),12000);j=int(c.argmax());cc=c[j]/(np.linalg.norm(g)*np.linalg.norm(r[2]-r[2].mean())+1e-9)
        jn=r[2][[(j+e)%12000 for e in range(-4,5)]].max();out.append((round(float(cc),2),a,'at its join',round(float(np.exp(jn)),1)))
    return q['name'],(f"{len(r[3])} clicks a turn from {(q['start']+r[4]*12)//60:.0f}:{(q['start']+r[4]*12)%60:02.0f}",[round(v) for v,_ in sorted(r[3])[::-1][:5]],sorted(out)[::-1][:2])
P=json.load(open(f'{n}.places.json'))
print('beds of 12 s:',{a:[round(t/1000,2) for t in np.argsort(-f)[:1]]+[round(float(np.exp(f.max())),1),'join',round(float(np.exp(max(f[:3].max(),f[-3:].max()))),1)] for a,f in F.items()})
for a,b in ProcessPoolExecutor(4).map(one,P):
    if b:print(a[:24].ljust(24),*b)
