"""Does a room's bass swell near a wall as it does in life?   python realism/walls.py
Held against Waterhouse 1955 (JASA 27, 247): sound from every side at once, one hard wall. push 1, the games' setting, is meant to be more than life."""
import json,subprocess,numpy as np,soundfile as sf,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));O='/tmp/realism/walls';os.makedirs(O,exist_ok=True)
P={};D=[.15,.3,.5,1,2,5]
for push in(0,1):
    for d in D:
        P[f'w{push}_{d}']=dict(world=dict(rooms=dict(r=dict(x=[-6,6],z=[-9,9],high=6,wall='stone',floor='stone'))),**{'from':dict(x=1,z=-3,y=1.5)},ear=dict(x=-6+d,z=1,h=0),push=push,secs=3,part='late')
    P[f'c{push}']={**P[f'w{push}_0.3'],'ear':dict(x=-5.7,z=8.7,h=0)}
json.dump(P,open(O+'/p.json','w'));subprocess.run(['node',R+'/realism/ir.cjs',O+'/p.json',O],env={**os.environ,'ROOT':R},check=True,stdout=subprocess.DEVNULL)
F=[63,125,250,500,1000]
def lev(n):
    x,sr=sf.read(f'{O}/{n}.wav');X=(abs(np.fft.rfft(x,axis=0))**2).sum(1);f=np.fft.rfftfreq(len(x),1/sr);return np.array([10*np.log10(X[(f>c/1.41)&(f<c*1.41)].sum()) for c in F])
miss=[]
print('                       at',F,'Hz')
for push in(0,1):
    ref=lev(f'w{push}_5')
    for d in D[:-1]:
        th=[10*np.log10(np.mean([1+np.sinc(4*f*d/343) for f in np.linspace(c/1.41,c*1.41,30)])) for c in F]
        if not push:miss+=list(abs(lev(f'w0_{d}')-ref-th))
        print('push',push,'wall at',d,'m  ours',' '.join('%5.1f'%v for v in lev(f'w{push}_{d}')-ref),' exact, one wall',' '.join('%5.1f'%v for v in th))
    print('push',push,'corner .3 m   ',' '.join('%5.1f'%v for v in lev(f'c{push}')-ref))
print('usual miss at push 0: %.1f dB, worst %.1f'%(np.mean(miss),max(miss)));assert max(miss)<1
