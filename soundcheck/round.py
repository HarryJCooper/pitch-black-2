#!/usr/bin/env python3
"""Does a room's ring sit all round you, or inside your head? How alike your two ears are while it fades: 1 = the same in both (in your head), near 0 = all round.
  python3 round.py real LIBRARY            real rooms, dummy heads and human-spaced pairs (tuning half only)
  python3 round.py clicks OUT [OUT2 ...]   what clicks.cjs wrote (use ECHOES= for traced rooms)
  python3 round.py rooms OUT [OUT2 ...]    what real/traced.py wrote: a clap in every room, made-up echo and traced one
  python3 round.py play FILE.wav [...]     a recording: the ends of sounds that die away in the clear, in each place of FILE.places.json
  python3 round.py test                    made-up rings with known answers
80 to 280 ms after the sound, or with --late 280 to 780 ms: use both, a fault can sit in one alone (the traced rooms of 30 Dec 2026 did: .17 early, .31 late). By octave, best match within 1 ms either way: two unrelated ears still read about .1 to .2 this way, so compare only figures made here."""
import sys,json,os
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
SR=48000;B=[250,500,1000,2000,4000];SOS=[butter(3,[f/2**.5,f*2**.5],'band',fs=SR,output='sos') for f in B];LATE='--late' in sys.argv;A,Z=(int(.28*SR),int(.78*SR)) if LATE else (int(.08*SR),int(.28*SR))
def alike(w):
    n=2*len(w);c=np.fft.irfft(np.fft.rfft(w[:,0],n)*np.conj(np.fft.rfft(w[:,1],n)),n);e=(w**2).sum(0)
    return float(np.r_[c[-48:],c[:49]].max()/np.sqrt(e[0]*e[1]+1e-30))
def ring(x):
    """one sound in a room, from a little before it"""
    p=(x**2).sum(1);i=int(np.argmax(p));out=[]
    for s in SOS:
        y=sosfiltfilt(s,x,axis=0);w=y[i+A:i+Z];q=y[-4800:]
        out.append(alike(w) if len(w)==Z-A and (w**2).mean()>4*(q**2).mean()+1e-16 else np.nan)
    return out
def row(v):return '  '.join('   --' if not np.isfinite(a) else f'{a:5.2f}' for a in v)
def med(v):
    v=np.array(v,float);return [np.nanmedian(v[:,k]) if np.isfinite(v[:,k]).any() else np.nan for k in range(len(B))]
def one(f):
    x,sr=sf.read(f,always_2d=True);return ring(x) if sr==SR else [np.nan]*len(B)
def play(f):
    x,sr=sf.read(f,always_2d=True,dtype='float32');assert sr==SR;p=Path(f).with_suffix('.places.json');P=json.load(open(p)) if p.exists() else [dict(name='all',start=0,end=len(x)/sr)];H=480;out={}
    for q in P:
        a=x[int(q['start']*SR):int(q['end']*SR)];R=[[] for _ in B]
        for k,s in enumerate(SOS):
            y=sosfiltfilt(s,a,axis=0);n=len(y)//H;e=10*np.log10((y[:n*H]**2).sum(1).reshape(-1,H).mean(1)+1e-12);last=-99
            for i in range(5,n-Z//H-30):
                # a peak, then a steady fall: it goes on falling through the part looked at and for 300 ms after, so it is a ring and not the background
                if i-last<30 or e[i]<e[i-5:i+6].max():continue
                m=e[i+A//H:i+Z//H+30].reshape(-1,10).mean(1)
                if e[i]-m[0]<4 or (np.diff(m)>(-.3 if LATE else -.7)).any() or m[1]-m[-1]<4:continue
                last=i;R[k].append(alike(y[i*H+A:i*H+Z]))
        out[q['name']]=([float(np.median(r)) if len(r)>=5 else np.nan for r in R],[len(r) for r in R])
    return f,out
if __name__=='__main__':
    m,*F=[a for a in sys.argv[1:] if a!='--late'];print(f'{"":44s}','  '.join(f'{f:5d}' for f in B),' Hz')
    if m=='real':
        G={}
        with ProcessPoolExecutor(3) as ex:
            R=[r for r in json.load(open(F[0]+'/tuning/index.json')) if r['ears']==2 and r['set']!='openair']
            for r,v in zip(R,ex.map(one,[F[0]+'/'+r['file'] for r in R],chunksize=8)):G.setdefault(r['space'],[]).append(v)
        T=[med(v) for v in G.values()]
        for k,v in G.items():print(f'{k:36s} {len(v):4d}   ',row(med(v)))
        print(f'{"MIDDLE ROOM":44s}',row(med(T)))
    elif m=='clicks':
        for d in F:
            G={}
            for r in json.load(open(d+'/clicks.json')):
                x=np.fromfile(f"{d}/{r['i']}.f32",'<f4').reshape(-1,2).astype(float);G.setdefault('his' if r['whose']=='his' else 'yours',[]).append(ring(x))
            for k,v in G.items():print(f'{Path(d).name+", "+k:36s} {len(v):4d}   ',row(med(v)))
            print(f'{Path(d).name+", ALL":44s}',row(med([a for v in G.values() for a in v])))
    elif m=='rooms':
        for d in F:
            N=json.load(open(d+'/rows.json'))['names'];K=[k for k in N if os.path.exists(f'{d}/{k}.wav')]
            with ProcessPoolExecutor(3) as ex:V=dict(zip(K,ex.map(one,[f'{d}/{k}.wav' for k in K],chunksize=8)))
            for t,w in(('0','made up'),('1','traced')):
                G={}
                for k in K:
                    if k.endswith('~'+t):G.setdefault(N[k],[]).append(V[k])
                if t=='1':
                    for n,v in sorted(G.items(),key=lambda q:-np.nan_to_num(med(q[1])[2]))[:6]:print(f'  most alike: {n[:30]:32s}',row(med(v)))
                print(f'{Path(d).name+", "+w:36s} {len(G):4d}   ',row(med([med(v) for v in G.values()])))
    elif m=='play':
        for f,o in map(play,F):
            print(Path(f).name)
            for k,(v,n) in o.items():print(f'  {k[:30]:30s} {str(n[2]):>4s} rings  ',row(v))
            print(f'  {"MIDDLE PLACE":42s}',row(med([v for v,_ in o.values()])))
    elif m=='test':
        r=np.random.default_rng(1);n=SR*4;NN=SR*(3 if LATE else 1);d=np.exp(-np.arange(n)/SR*(3 if LATE else 7))[:,None];bad=0
        for a in(0,.5,1):
            c=r.normal(size=(n,1));x=(np.sqrt(a)*c+np.sqrt(1-a)*r.normal(size=(n,2)))*d*.1;x=np.r_[np.zeros((4800,2)),x];x[4800]=1;v=ring(x);ok=abs(v[2]-max(a,.1))<.15;bad+=not ok;print(f'{"made to be "+str(a):44s}',row(v),'ok' if ok else 'WRONG')
            y=np.concatenate([x[4000:NN]*.5 for _ in range(12)])+r.normal(size=(12*(NN-4000),2))*1e-5;sf.write('/tmp/ears-test.wav',y,SR,subtype='FLOAT');v,k=play('/tmp/ears-test.wav')[1]['all'];ok=abs(v[2]-max(a,.1))<.2;bad+=not ok;print(f'{"  the same, found in a recording":44s}',row(v),k,'ok' if ok else 'WRONG')
        os.remove('/tmp/ears-test.wav');print('all ok' if not bad else f'{bad} WRONG');sys.exit(bad>0)
