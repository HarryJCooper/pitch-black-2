"""Does an echo repeat at one fixed spacing, brrrr, instead of dying away smoothly? Two bare walls facing each other do that, and it
sounds like a fault when it is strong. Also hears a sound doubled by a fixed short delay.
  python3 soundcheck/flutter.py OUT [OUT2 ...]            OUT is what bright-probe.cjs wrote: one click in every place
  python3 soundcheck/flutter.py --play FILE [FOLDER ...]  a recording with chapters, or a folder of numbered wavs: finds it in play
  python3 soundcheck/flutter.py --test                    made-up echoes with known answers
  every   milliseconds between repeats
  comb    how alike the sound is to itself that much later, 0 to 1, over what chance gives. .1 can be heard on a click"""
import sys,json,re,subprocess
from pathlib import Path
import numpy as np,soundfile as sf
from scipy.ndimage import uniform_filter1d
from scipy.signal import find_peaks
SR=48000;LO,HI=.009,.1;N=16384;F=np.fft.rfftfreq(2*N,1/SR);BAND=((F>900)&(F<7000)).astype(float)
def self_alike(y):
    """How alike a stretch is to itself later, at each lag, with its own colour taken out first."""
    P=abs(np.fft.rfft(y*np.hanning(len(y)),2*N))**2;p=P/(uniform_filter1d(P,201)+1e-20)*BAND;a=np.fft.irfft(p);m=int(HI*2.1*SR);return a[:m]/a[0]
def peak(a):
    """The best fixed spacing: a narrow spike, and its second at twice the lag. Returns lag in ms, height, and how far it stands clear."""
    e=uniform_filter1d(abs(a),5);lo,hi=int(LO*SR),int(HI*SR);near=np.median(abs(a[lo:]))*1.0;q,_=find_peaks(e[lo:hi],distance=20);q=q+lo
    if not len(q):return 0.,0.,0.
    two=np.array([e[2*i-8:2*i+9].max() if 2*i+9<len(e) else 0 for i in q]);s=e[q]+.7*two;i=q[int(s.argmax())];h=float(e[max(0,i-3):i+4].max())
    # a held note or a mains hum is alike at every turn of its own wave: at delays shorter than any room here gives, or without ever tiring
    k=[e[max(0,int(i*m)-6):int(i*m)+7].max() for m in range(2,int(.2*SR/i)+1) if i*m+7<len(e)];note=e[int(.0014*SR):int(.0085*SR)].max()>.75*h or len(k)>5 and np.mean(k[3:])>.8*h
    return i/SR*1000,0. if note else h,float(s.max()/(near+1e-12))
def click(y):
    """One click's echo. The first 25 ms are the nearest walls, which are meant to be separate."""
    p=(y**2).sum(1);at=int(np.argmax(p>.1*p.max()));w=y[at+int(.025*SR):at+int(.025*SR)+int(.34*SR)]
    # stop once the echo is 60 dB under the click: nobody hears a pattern down there, and flattening would blow the near silence up into one
    loud=p[at:at+1500].mean();gone=np.flatnonzero(uniform_filter1d((w**2).sum(1),1500)<loud*GONE)
    if len(gone):w=w[:gone[0]]
    if len(w)<SHORT or (w**2).mean()<1e-11:return None
    # flattened, so late repeats count as much as early ones
    e=np.sqrt(np.maximum(uniform_filter1d((w**2).sum(1),1500),0))[:,None];w=w/(e+e.max()*1e-3);a=sum(self_alike(w[:,c]) for c in range(w.shape[1]))/w.shape[1];return peak(a)
def scan(x,win=3.0,hop=.5):
    """In play. Every stretch of a few seconds, whitened piece by piece and averaged, so only a spacing that stays put is left."""
    n=N;h=n//2;A=[]
    for i in range(0,len(x)-n,h):
        s=x[i:i+n];A.append(np.mean([self_alike(s[:,c]) for c in(0,1)],0) if (s**2).mean()>1e-9 else np.full(int(HI*2.1*SR),np.nan))
    A=np.array(A,np.float32);k=max(2,int(win*SR/h));out=[]
    for i in range(0,len(A)-k+1,max(1,int(hop*SR/h))):
        g=A[i:i+k];g=g[np.isfinite(g[:,0])]
        if len(g)>k//2:out.append(((i+k/2)*h/SR,*peak(g.mean(0))))
    return out
GONE,SHORT=1e-6,4000   # 60 dB down, as power; and 83 ms, the least echo that can hold a pattern
CLICK,CLEAR=.1,9   # a click: above this it is heard as a brrr. play: the spike this many times the usual
PLAY=.045;HEARD=.06
def runs(S):
    """Stretches of play where the same spacing holds."""
    out=[]
    for t,l,h,z in S:
        if h<PLAY or z<CLEAR:continue
        if out and abs(out[-1]['every']-l)<.25 and t-out[-1]['to']<4:o=out[-1];o['to']=t;o['comb']=max(o['comb'],h);o['n']+=1
        else:out.append({'from':t,'to':t,'every':l,'comb':h,'n':1})
    return [o for o in out if o['n']>1]
def takes(src):
    p=Path(src)
    if p.is_dir():
        for f in sorted(p.glob('*.wav'),key=lambda f:[int(v) for v in re.findall(r'\d+',f.stem)] or [0]):
            j=f.with_suffix('.json');L=json.loads(j.read_text()) if j.exists() else [];name=next((l['title'] for l in L if l.get('title')),f.stem);yield name,sf.read(f,always_2d=True)[0],[(l['t'],l['room']) for l in L if l.get('e')=='room']
        return
    C=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_chapters','-of','json',src]))['chapters'] or [None]
    for c in C:
        cut=['-ss',c['start_time'],'-to',c['end_time']] if c else [];b=subprocess.check_output(['ffmpeg','-v','error',*cut,'-i',src,'-map','0:a','-ac','2','-ar',str(SR),'-f','f32le','-']);yield (c['tags']['title'] if c else p.stem),np.frombuffer(b,np.float32).reshape(-1,2).astype(float),[]
def clock(t):return f'{int(t)//60}:{int(t)%60:02d}'
def places(x,rooms=()):
    """The spacings that hold in one take, by room: total seconds, strongest first."""
    G={}
    for o in runs(scan(x)):
        o['room']=next((r for t,r in reversed(rooms) if t<=(o['from']+o['to'])/2),'');g=next((g for g in G.values() if g['room']==o['room'] and abs(g['every']-o['every'])<.4),None)
        if g:g['secs']+=o['to']-o['from']+1;g['at'].append(o['from']);g['comb']=max(g['comb'],o['comb'])
        else:G[len(G)]=dict(room=o['room'],every=o['every'],comb=o['comb'],secs=o['to']-o['from']+1,at=[o['from']])
    return sorted((g for g in G.values() if g['secs']>=3 and g['comb']>=HEARD),key=lambda g:-g['comb'])
def play(src):
    for name,x,rooms in takes(src):
        for g in places(x,rooms):print(f"  {name[:28]:28} {g['room']:10} every {g['every']:5.1f} ms, walls {g['every']*.1715:4.1f} m apart  comb {g['comb']:.2f}  {g['secs']:3.0f} s from {clock(g['at'][0])}")
def test():
    rng=np.random.default_rng(1);bad=0
    def echo(T,gap=0,keep=.8,amp=.1,secs=1.5):
        n=int(secs*SR);y=rng.standard_normal((n,2))*(10**(-3*np.arange(n)/SR/T))[:,None]*.02;y[0]=1
        if gap:
            g=rng.standard_normal(200)*np.exp(-np.arange(200)/40)
            for h in range(1,int(secs/gap*1000)-1):i=int(h*gap/1000*SR);y[i:i+200]+=(g*amp*keep**h)[:len(y)-i,None]
        return y
    for what,y,want in(('smooth 1 s',echo(1),None),('smooth .4 s',echo(.4),None),('brrr every 27 ms',echo(.8,27),27),('brrr every 62 ms',echo(1.2,62,.88),62),('brrr every 15 ms',echo(.8,15,.86),15)):
        l,h,z=click(y);ok=(h<CLICK) if want is None else abs(l-want)<.3 and h>CLICK;bad+=not ok;print('ok ' if ok else 'BAD',what,f'{l:.1f} ms, comb {h:.2f}, clear {z:.0f}')
    # a nearly dead room, then a pattern more than 60 dB down that nobody could hear
    y=echo(.1);y[int(.1*SR):]=0;g=rng.standard_normal(200)*np.exp(-np.arange(200)/40)*6e-5
    for i in range(int(.05*SR),len(y)-200,int(.0233*SR)):y[i:i+200]+=g[:,None]
    r=click(y);ok=not r or r[1]<CLICK;bad+=not ok;print('ok ' if ok else 'BAD','nearly dead, a pattern too faint to hear',r and round(float(r[1]),2))
    from scipy.signal import fftconvolve
    n=8*SR;dry=np.zeros(n)
    for t in np.arange(.3,7.5,.55):i=int(t*SR);dry[i:i+4000]+=rng.standard_normal(4000)*np.exp(-np.arange(4000)/500)
    buzz=np.zeros(n);buzz[np.flatnonzero(np.diff(np.floor(np.cumsum(115+15*np.sin(np.arange(n)/SR*5))/SR)))]=1;hum=fftconvolve(buzz,rng.standard_normal(300)*np.exp(-np.arange(300)/60))[:n]*(np.sin(np.arange(n)/SR*4)>0)
    sq=np.sign(np.sin(2*np.pi*392*np.arange(n)/SR))*.1*(np.arange(n)%SR<SR*.8)
    for what,e,want,more in(('steps, smooth room',echo(1),None,0),('steps, brrr every 27 ms',echo(.8,27),27,0),('steps, smooth room, a tune',echo(1),None,sq)):
        x=np.stack([fftconvolve(dry+.05*hum+more,e[:,c])[:n] for c in(0,1)],1);R=runs(scan(x+rng.standard_normal(x.shape)*1e-4));ok=(not R) if want is None else bool(R) and all(abs(r['every']-want)<.3 for r in R);bad+=not ok;print('ok ' if ok else 'BAD',what,[(round(r['every'],1),round(r['comb'],2)) for r in R])
    return bad
if __name__=='__main__':
    a=sys.argv[1:]
    if a[0]=='--test':sys.exit(test())
    if a[0]=='--play':
        for s in a[1:]:print(Path(s).name);play(s)
        sys.exit()
    from bright import cuts
    for o in a:
        R=[(n,c and click(c[0])) for n,c in cuts(o)];B=sorted((x for x in R if x[1] and x[1][1]>CLICK and x[1][2]>CLEAR),key=lambda x:-x[1][1]);print(f"{Path(o).name}: {len(B)} of {len(R)} places repeat");[print(f"  {n[:32]:32} every {p[0]:5.1f} ms  comb {p[1]:.2f}  clear {p[2]:.0f}") for n,p in B]
