"""How loud is a room against the sound itself?   python3 real/arni.py LIBRARY OUT ENGINE_ROOT [more ENGINE_ROOTs]
Aalto's Arni room: a source that sends the same every way, five microphones at measured places, and walls that go from hard to soft.
So nothing here depends on how a loudspeaker is aimed. For each octave: the room's energy over the direct sound's, real, by the textbook
(Sabine, less what the first echo takes), and from the engine, which is given the room's size, its measured fade, and a source that is no mouth (out)."""
import sys,os,json,glob,re,subprocess,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt,resample_poly
from steady import steady
W,OUT,ROOTS=os.path.abspath(sys.argv[1]),os.path.abspath(sys.argv[2]),[os.path.abspath(a) for a in sys.argv[3:]];SR=48000;B=[31.25*2**i for i in range(9)];LOOK=[500,1000,2000,4000,8000]
SIZE=(8.91,6.30,3.6);S=(2.40,1.80,1.43);M={1:(7.16,2.00,1.35),2:(6.91,4.81,1.39),3:(4.45,3.80,1.44),4:(1.30,3.15,1.54),5:(3.81,1.45,1.54)};V=np.prod(SIZE)
sos={f:butter(4,[f/2**.5,min(f*2**.5,.49*SR)],'band',fs=SR,output='sos') for f in B}
def onset(x):p=(x**2).sum(1);return int(np.argmax(p>.05*p.max()))
def parts(x):
    """Direct energy and the rest, by octave. The direct sound is cut out first and filtered after, so nothing leaks across."""
    i=onset(x);a=max(0,i-48);n=int(.0021*SR);d=np.zeros((SR//2,x.shape[1]));d[9600:9600+n+48]=x[a:i+n]*np.r_[np.ones(n+24),np.linspace(1,0,24)][:len(x[a:i+n]),None];r=np.zeros((9600+len(x)-a,x.shape[1]));r[9600:]=x[a:];r[9600:9600+n+48]-=d[9600:9600+n+48]
    o=[]
    for f in LOOK:y=(sosfiltfilt(sos[f],r,axis=0)**2).sum(1);k=9600+48+int(.05*SR);o.append((np.sum(sosfiltfilt(sos[f],d,axis=0)**2),y.sum(),y[:k].sum(),y[k:].sum()))
    return o
def fade(x,f):
    e=(sosfiltfilt(sos[f],x[onset(x):],axis=0)**2).sum(1);q=e[:len(e)//480*480].reshape(-1,480).mean(1);nf=np.median(q[-20:]);k=np.flatnonzero(q<nf*4);end=(k[k>3][0] if (k>3).any() else len(q))*480;c=np.cumsum((e[:end]-nf)[::-1])[::-1];L=10*np.log10(np.maximum(c/c[0],1e-9));t=np.arange(end)/SR;u=(L<-4)&(L>-24)
    return -60/np.polyfit(t[u],L[u],1)[0]
def load(f):
    x,sr=sf.read(f,always_2d=True);return resample_poly(x,160,147,axis=0) if sr==44100 else x
R={};T={}
for f in sorted(glob.glob(W+'/tuning/arni/*.flac')):
    c,m=re.match(r'(.*)_mic(\d)\.flac',os.path.basename(f)).groups();x=load(f);R[c,int(m)]=parts(x);T.setdefault(c,[]).append([fade(x,b) for b in B])
T={c:np.median(v,0) for c,v in T.items()};P={} # the engine reads nine fades from 63 Hz to 16 kHz, ours here are 31 Hz to 8 kHz. Its ear is always 1.6 m up, so the source moves instead
for c,m in R:
    e=M[m];P[f'{c}_m{m}']=dict(world=dict(rooms=dict(r=dict(x=[0,SIZE[0]],z=[0,SIZE[1]],high=SIZE[2],wall='plaster',floor='wood',lasts=[float(np.clip(v,.1,6)) for v in [*T[c][1:],T[c][8]*.6]],out=[0]*9))),**{'from':dict(x=S[0],z=S[1],y=1.6+S[2]-e[2])},ear=dict(x=e[0],z=e[1],h=float(np.arctan2(S[0]-e[0],e[1]-S[1]))),push=0,secs=float(max(1,T[c].max()*1.1)))
os.makedirs(OUT,exist_ok=True);json.dump(P,open(OUT+'/places.json','w'));db=lambda a:10*np.log10(a)
def text(c,m):
    r=np.linalg.norm(np.subtract(S,M[m]));t=np.array([T[c][B.index(f)] for f in LOOK]);A=.161*V/t;return 16*np.pi*r*r/A*np.exp(-13.8*r/343/t)*np.exp(-13.8*.0021/t)
K=sorted(R);real=np.array([[db(r/d) for d,r,*_ in R[k]] for k in K]);split=[np.array([[db(q[j]/q[0]) for q in R[k]] for k in K]) for j in(2,3)];book=np.array([db(text(*k)) for k in K]);far=np.array([np.linalg.norm(np.subtract(S,M[m])) for _,m in K]);print(len(K),'clips; fade at 1 kHz from %.2f to %.2f s'%(min(v[5] for v in T.values()),max(v[5] for v in T.values())))
def say(n,x):
    d=x-real;print(f'{n:9s} against real, dB: '+'  '.join(f'{f}: {np.median(d[:,i]):+.1f} (spread {np.std(d[:,i]):.1f})' for i,f in enumerate(LOOK))+'  | by distance, 1 to 4 kHz: '+'  '.join(f'{np.median(far[far==q]):.1f} m {np.median(d[far==q][:,1:4]):+.1f}' for q in sorted(set(far))))
say('textbook',book)
for r in ROOTS:
    v=subprocess.run(['git','-C',r,'log','-1','--format=%h'],capture_output=True,text=True).stdout.strip();f=steady(r,OUT);os.path.exists(f'{OUT}/{v}') or subprocess.run(['node',f,OUT+'/places.json',f'{OUT}/{v}'],check=True,env={**os.environ,'ROOT':r},stdout=subprocess.DEVNULL)
    # a head hears straight ahead differently from the sides and behind, and the room comes from all round. The real microphones don't have a head, so take that out
    N=36;az=np.arange(N)*2*np.pi/N;up=np.zeros(N);Q={f'd{n}':dict(world=dict(rooms=dict(r=dict(x=[-20,20],z=[-20,20],high=8,wall='plaster',floor='wood'))),**{'from':dict(x=float(2*np.sqrt(1-u*u)*np.sin(a)),z=float(-2*np.sqrt(1-u*u)*np.cos(a)),y=float(1.6+2*u))},ear=dict(x=0,z=0,h=0),push=0,secs=1,part='straight') for n,(u,a) in enumerate(zip(up,az))}
    Q['front']=dict(Q['d0'],**{'from':dict(x=0,z=-2,y=1.6)});json.dump(Q,open(OUT+'/round.json','w'));subprocess.run(['node',f,OUT+'/round.json',f'{OUT}/{v}r'],check=True,env={**os.environ,'ROOT':r},stdout=subprocess.DEVNULL)
    E={n:np.array([a+b for a,b,*_ in parts(load(f'{OUT}/{v}r/{n}.wav'))]) for n in Q};head=db(np.mean([E[n] for n in Q if n!='front'],0)/E['front']);print('all round against straight ahead, the head alone, dB:',head.round(1))
    Y=[parts(load(f'{OUT}/{v}/{c}_m{m}.wav')) for c,m in K];y=[np.array([[db(q[j]/q[0]) for q in p] for p in Y])-head for j in(1,2,3)];say(v,y[0])
    for n,a,b in(('first 50 ms',y[1],split[0]),('after that',y[2],split[1])):print(f'          {n}: '+'  '.join(f'{f}: {np.median((a-b)[:,i]):+.1f}' for i,f in enumerate(LOOK)))
