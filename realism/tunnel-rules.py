"""Which simple rule carries sound down a tunnel? Worked out on paper for three real ones (long.json).   python realism/tunnel-rules.py
images: the sound's mirror images in the four walls, each pitch with the wall loss its own decay gives. pipe: a wave filling the tunnel and running down it, 2 pi / (width x height) loud next to 1 at 1 m, falling 60 dB in the distance sound covers in its decay time. Nothing is fitted. dB, 125 Hz to 4 kHz; a miss below 0 is too quiet.
Air loss here is a round figure for 20 C, not the day's weather."""
import json,os,numpy as np
D=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'long.json')));F=[125,250,500,1000,2000,4000]
AIR=np.array([.0004,.0010,.0019,.0037,.0090,.030]) # dB/m, 20 C 50 to 70%
say=lambda a:' '.join(f'{v:6.1f}' for v in a)
def oct3(v,first):g=[[i for i in q if 0<=i<len(v)] for q in ([k*3+j+first for j in range(3)] for k in range(6))];return np.array([10*np.log10(np.mean([10**(v[i]/10) for i in q])) if q else np.nan for q in g])
def mean3(v,first):g=[[i for i in q if 0<=i<len(v)] for q in ([k*3+j+first for j in range(3)] for k in range(6))];return np.array([np.mean([v[i] for i in q]) if q else np.nan for q in g])
def images(W,H,L,T,d,los=True,N=70):
    out=[]
    for b in range(6):
        if not np.isfinite(T[b]):out.append(np.nan);continue
        k=min(1,np.exp(-.161*W*H/(2*(W+H)*T[b])+4*W*H*AIR[b]/4.343/(2*(W+H))));m,n=np.meshgrid(np.arange(-N,N+1),np.arange(-N,N+1));q=d*d+(m*W)**2+(n*H)**2;out.append((k**(abs(m)+abs(n))*10**(-AIR[b]*np.sqrt(q)/10)/q).sum())
    return 10*np.log10(np.array(out))
def rule(W,H,L,T,d):
    V=W*H*L;S=2*(W*H+(W+H)*L);A=.161*V/T;return 10*np.log10(1/d**2+16*np.pi/A*np.exp(-13.8155*d/343/T))
def test(name,size,T,real,ref):
    W,H,L=size;mid=np.full(6,np.nanmean(T[2:4]));Ms={'images, one decay for all':lambda d:images(W,H,L,mid,d),'images, each pitch its own':lambda d:images(W,H,L,T,d),'own decay only':lambda d:-60*d/343/T,'the louder of the last two':None}
    print(f'\n{name}: decay {say(T)}');Q={k:[] for k in Ms}
    for d,r in real.items():
        print(f'  {d:6.1f} m real {say(r)}')
        for k,f in Ms.items():
            v=f(d)-f(ref) if f else np.maximum(Ms['images, each pitch its own'](d)-Ms['images, each pitch its own'](ref),Ms['own decay only'](d)-Ms['own decay only'](ref));Q[k].append(v-r)
    for k,v in Q.items():print(f'  miss, {k:28s} {say(np.mean(v,0))}   typical {np.nanmean(np.abs(v)):.1f} dB')
t=D['tunnel'];test('Hong Kong',t['size'],np.mean([mean3(v,0) for v in t['edt'].values()],0),{int(k):oct3(v,0) for k,v in t['level_from_10m'].items()},10)
y=D['sydney'];dr={float(k):-np.array(v) for k,v in y['drop_from_5m'].items()};test('Sydney',y['size'],np.mean(list(y['t60'].values()),0),{k:v-dr[15.6] for k,v in dr.items() if k>16},15.6)
m=D['mine'];db={int(k):oct3([-q for q in v],-1) for k,v in m['db'].items()};test('Kyushu',m['size'],mean3(m['rt'],-1),{k:v-db[25] for k,v in db.items() if k>25},25)
print('\n==== absolute levels, nothing fitted')
E=lambda x:10**(np.asarray(x)/10)
def pipe(W,H,T,d):return 10*np.log10(2*np.pi/(W*H)*np.exp(-13.8155*d/343/T))
P={'Hong Kong':(t['size'],np.mean([mean3(v,0) for v in t['edt'].values()],0),{int(k):oct3(v,0) for k,v in t['level_from_10m'].items()},10),'Sydney':(y['size'],np.mean(list(y['t60'].values()),0),{k:v-dr[15.6] for k,v in dr.items() if k>16},15.6),'Kyushu':(m['size'],mean3(m['rt'],-1),{k:v-db[25] for k,v in db.items() if k>25},25)}
for n,(s,T,real,ref) in P.items():
    W,H,L=s
    fs={'images per pitch':lambda d:images(W,H,L,T,d),'pipe plus the straight sound':lambda d:10*np.log10(E(pipe(W,H,T,d))+1/d**2),'louder of images and pipe':lambda d:np.maximum(images(W,H,L,T,d),pipe(W,H,T,d))}
    print(n)
    for k,f in fs.items():
        v=np.array([f(d)-f(ref)-r for d,r in real.items()]);print(f'  {k:30s} mean miss {say(v.mean(0))}   typical {np.nanmean(abs(v)):.1f} dB, up to 500 Hz {np.nanmean(abs(v[:,:3])):.1f}')
