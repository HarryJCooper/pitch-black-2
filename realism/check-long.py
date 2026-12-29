"""How sound changes along a real road tunnel and a real corridor, against long.json.
    python realism/check-long.py ENGINE_ROOT [ENGINE_ROOT...]
Each place is given the decay measured in it, averaged over all distances, so what is tested is only how things change with distance."""
import sys,os,json,tempfile,numpy as np,soundfile as sf
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from measure import band,T
from score import click
D=json.load(open(os.path.join(H,'long.json')));F=(125,250,500,1000,2000,4000);say=lambda a:' '.join(f'{v:6.2f}' for v in a)
def octaves(v,power=False):
    v=np.array(v,float);g=[v[i*3:i*3+3] for i in range(6)];return np.array([10*np.log10(np.mean(10**(q/10))) if power else q.mean() for q in g])
def nine(o):return [round(float(v),2) for v in (o[0],*o,o[5]*.6,o[5]*.35)]
t,c=D['tunnel'],D['corridor'];edt={int(k):octaves(v) for k,v in t['edt'].items()};lev={int(k):octaves(v,True) for k,v in t['level_from_10m'].items()};rt={int(k):octaves(v) for k,v in c['rt30'].items()}
def place(size,wall,floor,lasts,frm,ear,secs):
    w,h,l=size;return {'world':{'rooms':{'r':{'x':[0,w],'z':[0,l],'high':h,'wall':wall,'floor':floor,'lasts':lasts}}},'from':{'x':w/2,'z':frm,'y':1},'ear':{'x':w/2,'z':ear,'h':0},'push':0,'secs':secs}
P={f't{d}':place(t['size'],'concrete','concrete',nine(np.mean(list(edt.values()),0)),1000,1000+d,8) for d in(10,*edt,*lev)}
Y=D['sydney'];drop={float(k):np.array(v) for k,v in Y['drop_from_5m'].items()};far={k:drop[15.6]-v for k,v in drop.items() if k>16}
P|={f's{d}':place(Y['size'],'concrete','concrete',nine(np.mean(list(Y['t60'].values()),0)),1150,1150+d,12) for d in drop}
P|={f'c{d}':place(c['size'],'plaster','carpet',nine(np.mean(list(rt.values()),0)),4,4+d,3) for d in rt}
def at(d,k):
    x,sr=sf.read(os.path.join(d,k+'.wav'));p=(x**2).sum(1);i=int(np.argmax(p>.1*p.max()));return x,sr,i
def fall(d,k,lo,hi):x,sr,i=at(d,k);return np.array([T((band(x,f,sr)**2).sum(1)[i:],sr,lo,hi) for f in F])
def loud(d,k):x,sr,i=at(d,k);return np.array([10*np.log10((band(x,f,sr)**2).sum()) for f in F])
for root in sys.argv[1:]:
    d=tempfile.mkdtemp();click(P,os.path.abspath(root),os.path.join(d,'p.json'),d);print('\n'+root,'at',F)
    e=[];
    for k,r in edt.items():o=fall(d,f't{k}',-.01,-10);e.append(o-r);print(f'  tunnel {k:3d} m, early decay, s      real {say(r)}   ours {say(o)}')
    print(f'    typical miss {say(np.nanmean(np.abs(e),0))}   all {np.nanmean(np.abs(e)):.2f} s');e=[];z=loud(d,'t10')
    for k,r in lev.items():o=loud(d,f't{k}')-z;e.append(o-r);print(f'  tunnel {k:3d} m, level from 10 m, dB real {say(r)}   ours {say(o)}')
    print(f'    typical miss {say(np.abs(e).mean(0))}   all {np.abs(e).mean():.1f} dB');e=[]
    z=loud(d,'s15.6')
    for k,r in far.items():o=loud(d,f's{k}')-z;e.append(o-r);print(f'  Sydney {k:5.1f} m, level from 15.6, dB  real {say(r)}   ours {say(o)}')
    print(f'    typical miss {say(np.abs(e).mean(0))}   all {np.abs(e).mean():.1f} dB');e=[]
    for k,r in rt.items():o=fall(d,f'c{k}',-5,-25);e.append(o-r);print(f'  corridor {k:2d} m, reverberation, s  real {say(r)}   ours {say(o)}')
    print(f'    typical miss {say(np.nanmean(np.abs(e),0))}   all {np.nanmean(np.abs(e)):.2f} s')
