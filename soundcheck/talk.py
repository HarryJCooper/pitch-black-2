"""The pacing timeline, and whether you can hear what matters: words, warnings and goals."""
import numpy as np
from ears import *
SP=(MID>280)&(MID<6500);IMP=np.interp(np.log(MID),np.log([200,500,1000,2000,4000,7000]),[.3,.8,1,1.2,1,.4])*SP;IMP=IMP/IMP.sum()
def clear(b,a,z,on):
    """0 to 1: how much of speech from a to z (frames) stands clear of what is under it. The idea behind the standard speech
    intelligibility index: the part of each band's 30 dB of speech that pokes out, weighted by what words need."""
    f=np.arange(max(0,a),min(b.n,z));near=np.arange(max(0,a-200),min(b.n,z+200));near=near[~on[near]]
    if len(f)<10:return None
    S=b.m[f].mean(0);N=np.percentile(b.m[near],60,axis=0) if len(near)>25 else np.percentile(b.m[f],6,axis=0)
    # something loud that only starts once the line is over, or stops just before it, doesn't cover the line
    sides=[q for q in(near[near<f[0]],near[near>f[-1]]) if len(q)>25]
    if len(sides)==2:N=np.minimum(N,np.maximum(np.minimum(*[np.percentile(b.m[q],60,axis=0) for q in sides]),np.percentile(b.m[f],10,axis=0)))
    if len(f)>60 and len(near)>25:               # the gaps between syllables show a background that dips under the voice
        q=np.percentile(b.m[near],25,axis=0);N=np.minimum(N,np.percentile(b.m[f],25,axis=0)*N/np.maximum(q,1e-9))
    N=np.maximum(N,1e-8);sn=10*np.log10(np.maximum(S-N,1e-9)/N);return float((np.clip((sn+15)/30,0,1)*IMP).sum())
def pacing(p):
    b=p.b;talk=p.talk;dur=p.dur;on=np.zeros(b.n,bool)
    for a,z in talk:on[int(a*FPS):int(z*FPS)]=True
    p.talkshare=float(on.mean());run=[]
    for a,z in talk:                             # talk that never leaves room to do anything
        if run and a-run[-1][1]<1.5:run[-1][1]=z
        else:run.append([a,z])
    p.runs=run;p.longest=max(run,key=lambda r:r[1]-r[0],default=[0,0]);edges=[0]+[x for r in run for x in r]+[dur]
    p.free=max((edges[i+1]-edges[i] for i in range(0,len(edges),2)),default=dur)
    k=60*FPS;c=np.convolve(on,np.ones(k)/k,'valid') if b.n>k else np.array([on.mean()]);p.busiest=float(c.max());p.busyat=float(c.argmax()/FPS)
    loud=b.loud;s=spans(loud<-58,1/FPS,join=.05,least=2);p.silent=[(a,z) for a,z in s]
    # one second at a time, for the picture: 2 talk, 1 something happening, 0 only the background
    n=int(dur);bed=np.percentile(loud,20);p.strip=[2 if on[i*FPS:(i+1)*FPS].mean()>.4 else 1 if len(loud[i*FPS:(i+1)*FPS]) and np.percentile(loud[i*FPS:(i+1)*FPS],92)>bed+9 else 0 for i in range(n)]
    p.words=[];
    for a,z in talk:
        v=clear(b,int(a*FPS),int(z*FPS),p.on)
        if v is not None and z-a>.6:p.words.append((a,z,v))
    return p
def rise(b,i,on=None):
    """How far a sound lifts clear of what came just before it, in its best band."""
    if i<30 or i+25>b.n:return None
    a=db(b.m[i-1:i+24]);z=db(b.m[i-28:i-3]);return float((np.percentile(a,90,axis=0)-np.median(z,axis=0)).max())
def align(p,t):
    """The log and the recording start a moment apart; slide one until the sounds line up."""
    e=db(p.b.m);d=np.maximum(0,np.diff(e,axis=0)).mean(1);t=np.array(t)
    def sc(o):
        i=((t+o)*FPS).astype(int);i=i[(i>2)&(i<len(d)-4)];return np.mean([np.minimum(6,d[i+j]) for j in(0,1,2)]) if len(i)>3 else 0
    O=np.arange(-1.5,1.5,.01);v=np.array([sc(o) for o in O]);z=float(O[v.argmax()]);return z if v.max()>v.mean()*1.35 else 0.
import re
WARN=re.compile(r'warn|alert|cue|whistle|click_mouth|chains|hum|knock|tap|bell|call|beacon|goal|catch|horn|mega|captain|valve',re.I)
def cues(p):
    """Everything in the log that is meant to be noticed: how many times it played and how often it was buried."""
    p.cue={};p.pairs=[]
    if not p.cues:return p
    if not hasattr(p,'offset'):p.offset=align(p,[t for t,_ in p.cues])
    G={}
    for t,n in p.cues:
        if n.startswith(('room:','level','done','say','check','found','under','up')):continue
        i=int((t+p.offset)*FPS);r=rise(p.b,i)
        if r is None:continue
        k=n if ':' in n else re.sub(r'\d+$','',n);G.setdefault(k,[]).append((r,i,bool(p.on[i])))
    for k,v in G.items():p.cue[k]=dict(n=len(v),lost=sum(r<6 for r,_,_ in v),under=sum(r<6 and o for r,_,o in v),rise=float(np.median([r for r,_,_ in v])),at=[round(i/FPS,1) for r,i,_ in v if r<6][:6])
    # the same sound sent through different places, such as an opening and a wall
    F={}
    for k,v in G.items():
        if ':' in k and len(v)>=2:F.setdefault(k.split(':')[0],{})[k.split(':')[1]]=np.mean([db(p.b.m[i:i+25].max(0)) for _,i,_ in v],0)
    for k,g in F.items():
        q=list(g)
        for a in range(len(q)):
            for z in range(a+1,len(q)):
                x,y=g[q[a]],g[q[z]];hi=MID>1500;p.pairs.append((k,q[a],q[z],float((x-y).mean()),float((x-y)[hi].mean()-(x-y)[~hi].mean())))
    return p
