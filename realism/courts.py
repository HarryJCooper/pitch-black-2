"""How fast does an open courtyard empty?   python realism/courts.py [--fit]
Traces sound ray by ray between four walls and a floor under an open sky, and holds two rules against it: sound flying every way alike (Eyring), and the slower one for sound that stays low between the walls. The engine takes whichever is slower.
Walls send a share s of what they return off at random, the rest like a mirror. --fit fits the slow rule again on half the wide courts and tests it on the other half.
Then eleven real places at 500 Hz: Granada's palace of Charles V and Corral del Carbon (T30, from the papers' tables) and nine yards between Korean flats (yards.json). In the engine a wall scatters .25 more than its material says; that figure was chosen on these same places, and only two of them, Granada and Korea Z2-2, are wide enough for the slow rule to matter. So they show it can fit, not that it must. The bullring in Ronda, looked at only afterwards, is the fair test: check-ronda.py."""
import sys,json,os,numpy as np
from multiprocessing import Pool
c=343.;ln=lambda q:-np.log(1-q);FIT=(.675,.793,.893,.565)
def trace(X,Z,H,aw,af,s,seed=1,n=20000,T=10.,dt=.01):
    g=np.random.default_rng(seed);L=np.array([X,Z,H]);p=np.tile([X/2,Z*.3,1.5],(n,1));u=g.normal(size=(n,3));u/=np.linalg.norm(u,axis=1)[:,None];e=np.ones(n);t=np.zeros(n);E=np.zeros(int(T/dt)+1)
    while len(e):
        with np.errstate(divide='ignore',invalid='ignore'):d=np.where(u>0,(L-p)/u,np.where(u<0,-p/u,np.inf))
        i=np.arange(len(e));k=d.argmin(1);m=d[i,k];b=t+m/c;top=len(E)-1;np.add.at(E,np.minimum(np.ceil(t/dt).astype(int),top),e);np.add.at(E,np.minimum(np.ceil(b/dt).astype(int),top),-e)
        up=u[i,k]>0;p=p+u*m[:,None];t=b;e=e*np.where(k==2,1-af,1-aw);v=~((k==2)&up)&(e>1e-7)&(t<T);p,u,e,t,k,up=p[v],u[v],e[v],t[v],k[v],up[v]
        i=np.arange(len(e));p[i,k]=np.where(up,L[k]*(1-1e-9),1e-9);u[i,k]*=-1;q=g.random(len(e))<s
        if q.any():w=g.normal(size=(q.sum(),3));w/=np.linalg.norm(w,axis=1)[:,None];w[np.arange(len(w)),k[q]]+=np.where(up[q],-1,1);u[q]=w/np.linalg.norm(w,axis=1)[:,None]
    s=np.cumsum(np.cumsum(E)[:-1][::-1])[::-1];d=10*np.log10(np.maximum(s/s[0],1e-30));i=np.flatnonzero((d<=-5)&(d>=-35));return -60/np.polyfit(i*dt,d[i],1)[0]
def even(X,Z,H,aw,af):W=2*(X+Z)*H;S=W+2*X*Z;return S*ln((W*aw+X*Z*af+X*Z)/S)*c/(4*X*Z*H)
def low(X,Z,H,aw,s,k=FIT):return c*(k[0]*ln(aw)*(1/X+1/Z)+k[1]*s**k[2]*(H/np.sqrt(X*Z))**k[3]/H)
def one(k):
    r=np.random.default_rng(k);deep=k%4==3;X=np.exp(r.uniform(*np.log((3,8) if deep else (8,70))));Z=X*r.uniform(1,2 if deep else 3);H=X*r.uniform(1.5,5) if deep else np.clip(X*np.exp(r.uniform(*np.log((.12,1.5)))),3,40);aw,af=np.exp(r.uniform(np.log(.02),np.log(.25),2));s=r.uniform(.1,.8);return X,Z,H,aw,af,s,trace(X,Z,H,aw,af,s,k),deep
def miss(q):q=abs(np.log(q));return f'typical miss {100*np.median(q):.0f}%, nine in ten within {100*np.percentile(q,90):.0f}%'
if __name__=='__main__':
    with Pool(5) as p:d=np.array(p.map(one,range(7000,7320),chunksize=4))
    d=d[np.isfinite(d[:,6])&(d[:,6]<8)];X,Z,H,aw,af,s,t,deep=d.T;e=even(X,Z,H,aw,af);K=FIT;use=deep<2
    if '--fit' in sys.argv:
        from scipy.optimize import least_squares
        odd=np.arange(len(d))%2>0;tr=odd&(deep<1);K=least_squares(lambda k:np.log(low(X,Z,H,aw,s,k)*t/13.8155)[tr],FIT,loss='soft_l1',f_scale=.1,bounds=([0]*4,[3]*4)).x;use=~odd;print('fitted again',K.round(3))
    b=np.minimum(e,low(X,Z,H,aw,s,K))
    for n,m in(('wide courts',deep<1),('deep wells',deep>0)):m&=use;print(f'{n} ({m.sum()})  every way alike: {miss((13.8155/e/t)[m])}   the slower of the two: {miss((13.8155/b/t)[m])}')
    P=[('Granada, round, 40 m with its galleries',35.4,35.4,14.2,.05,2.25),('Corral, 15 m opening',15,15,10,.055,1.1)]+[('Korea '+k,A**.5,A**.5,h,.04*(1-o)+o,(a+b)/2) for k,(o,A,h,a,b) in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'yards.json')))['zones'].items()];air=.0023/4.343*c;Q=[]
    print(f"{'500 Hz':42s}real   alike   slower of the two, walls scattering .45")
    for n,X,Z,H,a,t in P:o=13.8155/(even(X,Z,H,a,.05)+air);v=13.8155/(min(even(X,Z,H,a,.05),low(X,Z,H,a,.45))+air);Q.append((o/t,v/t));print(f'{n:42s}{t:.2f}   {o:.2f}    {v:.2f}')
    Q=np.array(Q);print('alike:',miss(Q[:,0]),'  slower of the two:',miss(Q[:,1]))
