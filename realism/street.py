"""How fast does a street empty, and how does it fade along its length?   python realism/street.py [ENGINE_ROOT]
Traces sound ray by ray between two walls, a hard ground and an open sky, and holds the engine's street against it. Walls send some of what they return off at random (s) and the rest like a mirror.
The engine's rule was fitted to 524 streets traced this way, 4 to 25 m wide and half to four times as high; these are others. A made-up street has flat, unbroken fronts and no side turnings, which real ones do.
How far to trust it: it agrees with the one real street we have figures for (7.9 m wide, 18 m high). The same tracing says a 15 m courtyard rings 5 seconds or more, when ten real yards ring about as long as our own rule says, 1 to 2, so flat walls keep level sound alive too long where it meets many of them.
That is why courtyards are not done this way, and why a wide, low road (30 m by 9, about 2 seconds) is the least certain of our streets."""
import numpy as np,sys
from multiprocessing import Pool
def run(a):
    W,H,L,al,af,s,seed,N=a;r=np.random.default_rng(seed);c=343.;dt=.01;M=300
    p=np.c_[np.full(N,W/2),np.full(N,1.5),np.zeros(N)];u=r.normal(size=(N,3));u/=np.linalg.norm(u,axis=1)[:,None];t=np.zeros(N);e=np.ones(N);B=[(6,14),(20,28),(40,52)];h=np.zeros((len(B),M))
    zs=-45.
    while len(t):
        with np.errstate(divide='ignore',invalid='ignore'):
            tx=np.where(u[:,0]>0,(W-p[:,0])/u[:,0],-p[:,0]/u[:,0]);ty=np.where(u[:,1]>0,(H-p[:,1])/u[:,1],-p[:,1]/u[:,1])
        d=np.minimum(tx,ty)
        # sample points uniformly by time: random times along the segment, 1 per dt/2
        k=np.maximum(1,np.ceil(d/(c*dt/2)).astype(int));idx=np.repeat(np.arange(len(d)),k);q=r.random(len(idx))*d[idx];w=e[idx]*d[idx]/k[idx]/c
        y=p[idx,1]+u[idx,1]*q;z=abs(p[idx,2]+u[idx,2]*q);T=((t[idx]+q/c)/dt).astype(int);g=(y<6)&(T<M)
        for j,(A,Z) in enumerate(B):m=g&(z>A)&(z<Z);np.add.at(h[j],T[m],w[m]/(Z-A)/2)
        p=p+u*d[:,None];t=t+d/c;top=(ty<=tx)&(u[:,1]>0);wall=tx<ty;fl=~top&~wall
        e=e*np.where(wall,1-al,np.where(fl,1-af,1));u=u.copy();u[wall,0]*=-1;u[fl,1]*=-1
        sc=np.flatnonzero(wall&(r.random(len(t))<s))
        if len(sc):
            S=np.sqrt(r.random(len(sc)));f=r.random(len(sc))*2*np.pi;sg=np.sign(u[sc,0]);u[sc]=np.c_[sg*np.sqrt(1-S*S),S*np.cos(f),S*np.sin(f)]
        ok=~top&(abs(p[:,2])<L/2)&(t<M*dt)&(e>1e-7);p,u,t,e=p[ok],u[ok],t[ok],e[ok]
    return h/N
def T(h,air=0,a=-5,b=-35,dt=.01):
    k=np.arange(len(h))*dt;e=np.cumsum((h*np.exp(-air*k))[::-1])[::-1];i=np.argmax(h>0);l=10*np.log10(e/e[i]+1e-30);m=(l<=a)&(l>=b);return -60/np.polyfit(k[m],l[m],1)[0]
JS="require('vm').runInThisContext(require('fs').readFileSync(process.argv[1],'utf8').split('const PBWorld=')[0]);console.log(JSON.stringify(JSON.parse(process.argv[2]).map(([W,H,L,al,af,s])=>{const S=new PBSpace.Space({rooms:{y:{x:[0,W],z:[0,L],high:H,open:'street',wall:{rough:s,soak:[al,al,al],stop:[12,25,42]},floor:{rough:.1,soak:[af,af,af],stop:[12,25,42]},full:0}}},0),r=S.byId.y;return[r.T[0],[10,24,46].map(d=>10*Math.log10(r.E[0])+20*Math.log10(S.arrive(S.from({x:W/2,z:L/2+d/2}),{x:W/2,z:L/2-d/2}).far))]})))"
def main():
    import subprocess,os,json
    root=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    Q=[(6,9,150,.05,.05,.2),(7.9,18,105,.055,.055,.2),(10,6,120,.06,.05,.25),(12,12,200,.05,.05,.15),(14,8,120,.06,.05,.25),(18,25,300,.08,.05,.2),(5,20,120,.05,.05,.1),(20,10,200,.1,.05,.3)]
    O=json.loads(subprocess.run(['node','-e',JS,root+'/pb3d/world.js',json.dumps(Q)],check=True,capture_output=True,text=True).stdout)
    with Pool(4) as P:H=P.starmap(run,[((*q,7,120000),) for q in Q])
    print('wide high long    ring, s: traced ours    the echo at 10, 24 and 46 m, dB: traced | ours');A=[];B=[]
    for q,h,(t,e) in zip(Q,H,O):
        t0=T(h[1],0,-5,-25);l=[10*np.log10(max(1e-9,x.sum()*4*np.pi*343/6/q[0]-1/d**2)) for x,d in zip(h,(10,24,46))];A.append(abs(np.log(t/t0)));B+=[a-b for a,b in zip(e,l)]
        print(f'{q[0]:4} {q[1]:4} {q[2]:4}   {t0:14.2f} {t:5.2f}   ',' '.join(f'{v:6.1f}' for v in l),' |',' '.join(f'{v:6.1f}' for v in e))
    print(f'usual miss: ring {100*(np.exp(np.mean(A))-1):.0f}%, loudness {np.mean(np.abs(B)):.1f} dB (ours {np.mean(B):+.1f})')
if __name__=='__main__':main()
