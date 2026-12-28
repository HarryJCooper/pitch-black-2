"""Where sounds sit: left, right or middle, over time."""
import numpy as np
from ears import *
HI=(MID>1500)&(MID<8500);LO=MID<800
def side(p):
    b=p.b;l,r=b.p[:,HI,0].sum(1),b.p[:,HI,1].sum(1);ild=10*np.log10((r+1e-9)/(l+1e-9));alive=db(l+r)>-62
    # below 800 Hz the ears hear a difference in time, not loudness
    d=np.angle(b.c[:,LO]*1)/(2*np.pi*MID[LO])*1e6;w=abs(b.c[:,LO]);itd=(d*w).sum(1)/(w.sum(1)+1e-12);p.ild=ild;p.itd=-itd
    def q(m):
        m=m&alive
        if m.sum()<50:return None
        v=ild[m];return dict(mean=float(v.mean()),left=float((v<-6).mean()),right=float((v>6).mean()),secs=float(m.sum()/FPS))
    on=np.zeros(b.n,bool)
    for a,z in p.talk:on[int(a*FPS):int(z*FPS)]=True
    p.voice=q(on);p.rest=q(~on);t=b.p.sum((0,1));p.lean=float(10*np.log10((t[1]+1e-12)/(t[0]+1e-12)))
    k=5*FPS;p.track=[None if not (alive[i:i+k]).any() else round(float(ild[i:i+k][alive[i:i+k]].mean()),1) for i in range(0,b.n,k)]
    p.feet=None;f=[int((t+getattr(p,'offset',0))*FPS) for t,n in p.cues if n.startswith('st_') and 'turn' not in n]
    f=[i for i in f if 5<i<b.n-20 and not on[i] and (rise_(b,i)>10)]
    if len(f)>=12:
        v=[ild[i:i+10][np.argmax(b.loud[i:i+10])] for i in f];p.feet=dict(n=len(v),side=float(np.median(np.abs(v))),lean=float(np.mean(v)))
    return p
def rise_(b,i):
    from talk import rise
    return rise(b,i) or 0
