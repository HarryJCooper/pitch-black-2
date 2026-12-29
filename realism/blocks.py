"""Pillars, thick walls and furniture past a doorway against a wave simulation that solves the sound pressure itself. python realism/blocks.py [WORLD.JS] [-v]
Pillars and walls: seen from above, hard all through and endlessly tall. --solve works those answers out again (a few minutes).
Past a doorway: in three dimensions, 2.1 m high, hard faces, kept in blocks.json as solved on 29 December 2026. And 24 more layouts, drawn at random, of a screen, cupboard or block past a doorway, seen from above.
Low cover: 24 crates, counters and low walls, 1 to 2.1 m high, that sound can go over, in three dimensions, ears at 1.6 m and the sound at 1.5.
Furniture: 40 screens, cupboards and blocks drawn at random, each solved standing alone, endlessly tall (sides only), endlessly wide (top only) and past a doorway. Never tune on these. The second 20 (seed 31) were drawn and solved only after 2.34 was finished.
Everything in three dimensions was solved again for 2.34: the box round it had been too small and swallowed sound, by 13 dB at worst.
Decibels lost against the open air, over an octave round 250 Hz and 1 kHz."""
import json, os, subprocess, sys
import numpy as np
C=343.
here=os.path.dirname(os.path.abspath(__file__));KEEP=os.path.join(here,'blocks.json')
THICK=[[(-20,0,0,d),s] for d,s in [(d,(-1.2,-1.5)) for d in (.1,.5,1,2)]+[(1,(-.3,-.8)),(1,(-4,-1.)),(3,(-1.2,-1.5))]]
PILLAR=[[(-w/2,w/2,0,d),s] for w,d in ((.4,.4),(.8,.8),(1.4,1.4),(2,.3),(.8,2.4)) for s in ((0,-1.5),(1.3,-1.))]
SETS={'thick wall':(THICK,lambda b:[(-3,b[3]+.6),(-1.5,b[3]+1),(-.6,b[3]+2),(-.3,b[3]+.7),(-4,b[3]+3)]),
      'pillar':(PILLAR,lambda b:[(0,b[3]+.5),(0,b[3]+1.5),(-.5,b[3]+.8),(-1.2,b[3]+2),(.6,b[3]+1.2),(-.2,b[3]+3)])}
def run(walls,src,rec,box,dx,T,fc):
    """walls: solid rects. pressure/velocity leapfrog, hard walls, sponge edge"""
    x0,x1,z0,z1=box;nx=int((x1-x0)/dx);nz=int((z1-z0)/dx);S=np.zeros((nx,nz),bool);X=x0+(np.arange(nx)+.5)*dx;Z=z0+(np.arange(nz)+.5)*dx
    for a,b,c,d in walls:
        ix=(X>a)&(X<b);iz=(Z>c)&(Z<d)
        if not ix.any():ix[np.argmin(abs(X-(a+b)/2))]=1
        if not iz.any():iz[np.argmin(abs(Z-(c+d)/2))]=1
        S|=ix[:,None]&iz[None,:]
    ux=(~S[1:]&~S[:-1]).astype(np.float32);uz=(~S[:,1:]&~S[:,:-1]).astype(np.float32);dt=dx/C/np.sqrt(2)*.98;k=np.float32(C*dt/dx)
    n=int(.6/dx);r=np.zeros(nx);r[:n]=((n-np.arange(n))/n)**2;r[-n:]=r[:n][::-1];q=np.zeros(nz);q[:n]=((n-np.arange(n))/n)**2;q[-n:]=q[:n][::-1];damp=np.exp(-12*dx*(np.maximum(r[:,None],q[None,:]))).astype(np.float32)
    p=np.zeros((nx,nz),np.float32);vx=np.zeros((nx-1,nz),np.float32);vz=np.zeros((nx,nz-1),np.float32);N=int(T/dt);i=lambda P:(int((P[0]-x0)/dx),int((P[1]-z0)/dx));s=i(src);R=[i(a) for a in rec];o=np.zeros((N,len(R)));t0=1.2/fc
    for t in range(N):
        vx-=k*(p[1:]-p[:-1])*ux;vz-=k*(p[:,1:]-p[:,:-1])*uz;p[1:-1,1:-1]-=k*(vx[1:,1:-1]-vx[:-1,1:-1]+vz[1:-1,1:]-vz[1:-1,:-1])
        u=np.pi*fc*(t*dt-t0);p[s]+=(1-2*u*u)*np.exp(-u*u);p*=damp;o[t]=[p[a] for a in R]
    return o,dt
def octave(o,dt,f,t0,win=None):
    n=o.shape[0];y=o.copy()
    F=np.fft.rfft(y,2*n,axis=0);q=np.fft.rfftfreq(2*n,dt);m=(q>f/2**.5)&(q<f*2**.5);y=np.fft.irfft(F*m[:,None],2*n,axis=0)[:n]
    return y
def loss(walls,src,rec,f,ms=None):
    dx=C/(f*1.5)/10;allx=[src[0]]+[r[0] for r in rec];allz=[src[1]]+[r[1] for r in rec];box=(min(allx)-2,max(allx)+2,min(allz)-1.8,max(allz)+1.8);d=[np.hypot(r[0]-src[0],r[1]-src[1]) for r in rec];T=max(d)/C+(ms or 12)/1000+4/f
    a,dt=run(walls,src,rec,box,dx,T,f);b,_=run([],src,rec,box,dx,T,f);A=octave(a,dt,f,0);B=octave(b,dt,f,0);return -10*np.log10((A**2).sum(0)/(B**2).sum(0))

def one(a):
    k,i,f=a;b,s=SETS[k][0][i];return k,i,f,[round(v,2) for v in loss([b],s,SETS[k][1](b),f).tolist()]
JS=r"""const fs=require('fs');require('vm').runInThisContext(fs.readFileSync(process.argv[1],'utf8').split('const PBWorld=')[0]);const {maps,asks}=JSON.parse(fs.readFileSync(0));
console.log(JSON.stringify(asks.map(([m,s,R])=>{const p=new PBSpace.Space(maps[m],0);return R.map(([x,z,y])=>{const q={x:s[0],z:s[1],y:s[2]},r=p.arrive(p.from({x,z,y}),q).air,l=Math.hypot(x-q.x,z-q.z);return[0,1].map(i=>r.loss[i]+20*Math.log10((r.gain??r.len)/l))})})))"""
if __name__=='__main__':
    a=[v for v in sys.argv[1:] if v[0]!='-'];world=a[0] if a else os.path.join(here,'../pb3d/world.js');kept=json.load(open(KEEP))
    if '--solve' in sys.argv:
        from multiprocessing import Pool
        with Pool(4) as p:kept['above']=p.map(one,[(k,i,f) for f in (250,1000) for k in SETS for i in range(len(SETS[k][0]))],chunksize=1)
        json.dump(kept,open(KEEP,'w'))
    maps=[];asks=[];true=[]
    def ask(name,f,m,s,R,t):maps.append(m);asks.append([len(maps)-1,s,R]);true.append((name,f,t))
    for k,i,f,t in kept['above']:
        b,s=SETS[k][0][i];ask(k,f,{'rooms':{'a':{'x':[-30,30],'z':[-30,30],'high':60,'dead':True}},'props':[{'x':b[:2],'z':b[2:],'high':60,'mat':'stone'}]},s,SETS[k][1](b),t)
    for w in kept['doorway']+kept['above a doorway']:ask(w['name'],w['f'],w['map'],w['from'],w['at'],w['lost'])
    for w in kept['low cover']:ask('low cover',w['f'],w['map'],w['from']+[1.5],[v+[1.6] for v in w['at']],w['lost'])
    for w in kept.get('furniture',[]):ask('furniture '+w['name'],w['f'],w['map'],w['from']+[1.5],[v+[1.6] for v in w['at']],w['lost'])
    O=json.loads(subprocess.run(['node','-e',JS,world],input=json.dumps({'maps':maps,'asks':asks}),capture_output=True,text=True,check=True).stdout)
    G={}
    for (name,f,t),o in zip(true,O):
        o=np.array(o)[:,0 if f==250 else 1];G.setdefault((name,f),[]).extend(o-np.array(t))
        if '-v' in sys.argv:print(f'{name:26} {f:5} exact',' '.join('%5.1f'%v for v in t),'  ours',' '.join('%5.1f'%v for v in o))
    for (name,f),d in G.items():print(f'{name:26} {f:5} Hz   typical miss {np.abs(d).mean():4.1f} dB   on average {np.mean(d):+5.1f}')
    for n,g in (('blocks',lambda k:k in SETS),('past a doorway, 24 layouts from above',lambda k:k=='seen from above'),('past a doorway in three dimensions, 5 layouts',lambda k:k not in SETS and k!='seen from above' and k!='low cover' and k[:9]!='furniture'),('low cover, 24 layouts in three dimensions',lambda k:k=='low cover'),('furniture, 40 layouts never tuned on',lambda k:k[:9]=='furniture')):d=np.concatenate([v for k,v in G.items() if g(k[0])]);print(f'{n}: typical miss {np.abs(d).mean():.2f} dB, on average {d.mean():+.2f}')
