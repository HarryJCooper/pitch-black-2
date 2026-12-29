"""What your two ears hear as you turn your head in a real room, and in ours.   python3 real/heads.py LIBRARY OUT ENGINE_ROOT [more]
Three Cologne rooms, 18 places, a dummy head at 12 turns. By octave: how much louder the near ear is in the direct sound and in the echo, and
how alike the two ears are in the early (5 to 80 ms) and late echo (1 = the same at both, so in the middle of the head; 0 = all round you)."""
import sys,os,json,re,subprocess,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
from steady import steady
LIB,OUT,ROOTS=os.path.abspath(sys.argv[1]),os.path.abspath(sys.argv[2]),[os.path.abspath(a) for a in sys.argv[3:]];SR=48000;B=[250,500,1000,2000,4000,8000];os.makedirs(OUT,exist_ok=True)
sos={f:butter(4,[f/2**.5,f*2**.5],'band',fs=SR,output='sos') for f in B};G=dict(audiolab=(3.78,6.53,3.0,3.78,1.29),classroom=(8.3,17.9,3.0,4.5,2.7),audimax=(16.8,20.45,7.5,8.4,3.0)) # wide, long, high, where y=0 is across, speakers from the front
db=lambda a:10*np.log10(np.maximum(a,1e-15))
def marks(x):
    p=(x**2).sum(1);i=int(np.argmax(p>.05*p.max()));x=np.r_[np.zeros((4800,2)),x[max(0,i-48):]];i=4848;o=[]
    for f in B:
        y=sosfiltfilt(sos[f],x,axis=0);W=[y[i-24:i+120],y[i+240:i+3840],y[i+3840:i+3840+int(.3*SR)]];r=[]
        for k,w in enumerate(W):
            e=(w**2).sum(0);r.append(db(e[0]/e[1]))
            if k:n=2*len(w);c=np.fft.irfft(np.fft.rfft(w[:,0],n)*np.conj(np.fft.rfft(w[:,1],n)),n);c=np.r_[c[-48:],c[:49]];r.append(c.max()/np.sqrt(e[0]*e[1]))
        o.append(r)
    return np.array(o).T # direct side, early side, early alike, late side, late alike
def T(x,f):
    y=sosfiltfilt(butter(4,[f/2**.5,min(f*2**.5,23000)],'band',fs=SR,output='sos'),x[:,0])**2;q=y[:len(y)//480*480].reshape(-1,480).mean(1);nf=np.median(q[-12:]);k=int(np.argmax(q));u=np.flatnonzero(q[k:]<nf*4);n=k+(u[0] if len(u) else len(q)-k);c=db(np.cumsum((q[k:n]-nf)[::-1])[::-1]);c-=c[0];t=np.arange(len(c))*.01;w=(c<-4)&(c>-22);return -60/np.polyfit(t[w],c[w],1)[0] if w.sum()>3 else np.nan
R=[r for u in('tuning',) for r in json.load(open(f'{LIB}/{u}/index.json')) if r['set']=='koln'];X={};P={};F={}
for r in R:
    if r['ears']==1:F.setdefault(r['space'],[]).append([T(sf.read(f"{LIB}/{r['file']}",always_2d=True)[0],f) for f in [31.25*2**i for i in range(9)]])
F={k:np.nanmedian(v,0) for k,v in F.items()}
for v in F.values():ok=np.isfinite(v)&(v>.05);v[:]=np.interp(range(9),np.flatnonzero(ok),v[ok])
for r in R:
    if r['ears']!=2:continue
    n=os.path.basename(r['file'])[:-5];w,l,h,y0,z0=G[r['space'][8:]];S,E=r['source'],r['ear'];X[n]=(marks(sf.read(f"{LIB}/{r['file']}")[0]),r['turned_left'],r['space'][8:])
    P[n]=dict(world=dict(rooms=dict(r=dict(x=[0,w],z=[0,l],high=h,wall='plaster',floor='wood',lasts=[float(v) for v in [*F[r['space']][1:],F[r['space']][8]*.6]]))),**{'from':dict(x=y0-S[1],z=z0,y=1.6+S[2]-E[2])},ear=dict(x=y0-E[1],z=z0+E[0],h=float(-np.radians(r['turned_left']))),push=0,secs=1.2 if 'audimax' not in r['space'] else 2)
json.dump(P,open(OUT+'/places.json','w'));K=list(X);real=np.stack([X[k][0] for k in K]);turn=np.array([X[k][1] for k in K]);room=np.array([X[k][2] for k in K]);side=np.isin(turn,[60,90,120,240,270,300])
print(len(K),'clips; fade at 1 kHz',{k[8:]:round(float(v[5]),2) for k,v in F.items()});row=lambda a:'  '.join(f'{v:6.2f}' for v in a)
def say(n,m):
    print(n,' '*8,'  '.join(f'{f:6d}' for f in B))
    for t,j in(('near ear louder, direct, dB',0),('near ear louder, early echo, dB',1),('near ear louder, late echo, dB',3)):print(f'  {t:32s}',row(np.median(m[side,j]*np.where(turn[side]<180,-1,1)[:,None],0)))
    for g in G:print(f'  ears alike, early, {g:12s} ',row(np.median(m[room==g,2],0)),f'\n  ears alike, late,  {g:12s} ',row(np.median(m[room==g,4],0)))
say('real',real)
for r in ROOTS:
    v=subprocess.run(['git','-C',r,'log','-1','--format=%h'],capture_output=True,text=True).stdout.strip();os.path.exists(f'{OUT}/{v}') or subprocess.run(['node',steady(r,OUT),OUT+'/places.json',f'{OUT}/{v}'],check=True,env={**os.environ,'ROOT':r},stdout=subprocess.DEVNULL)
    say(v,np.stack([marks(sf.read(f'{OUT}/{v}/{k}.wav')[0]) for k in K]))
