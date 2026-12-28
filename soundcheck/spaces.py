"""The space fingerprint and the where-am-I test. Both leave speech out."""
import warnings,numpy as np
warnings.filterwarnings('ignore',category=RuntimeWarning)
from ears import *
TAIL=(.06,.12,.2,.32,.5,.8,1.2)                  # seconds after a sudden sound
WIDE=[(75,500),(500,2000),(2000,8000)];WB=[np.array([(m>=a)&(m<b) for m in MID]) for a,b in WIDE]
def hits(b,on):
    """Sudden sounds with room to hear what follows: steps, knocks, slams, drips."""
    e=db(np.stack([(b.m[:,w]).sum(1) for w in WB],1));n=len(e);o=[]
    if n<60:return o
    k=np.lib.stride_tricks.sliding_window_view(np.pad(e,((14,0),(0,0)),mode='edge'),12,axis=0)[:n];before=np.median(k,2)   # 140 to 20 ms before
    rise=np.maximum(0,e-before).mean(1)+.5*np.maximum(0,e-before).max(1);i=8
    while i<n-25:
        if rise[i]>13 and rise[i]==rise[max(0,i-6):i+7].max():
            o.append(i);i+=8
        else:i+=1
    return o
def decays(b,at):
    """How long each sudden sound takes to die once the sound itself is over and only the place is left: seconds for 60 dB,
    in three bands. Reads the last part of each fall, just before the background or the next sound covers it."""
    out=[]
    for w in WB:
        e=db(b.m[:,w].sum(1));r=[]
        for q,i in enumerate(at):
            nx=at[q+1]-3 if q+1<len(at) else b.n;pk=i+int(np.argmax(e[i:i+8]));m=min(700,nx-pk)
            if m<8:continue
            bed=np.percentile(e[max(0,i-350):i+350],6);s=e[pk:pk+m]
            if s[0]-bed<18:continue
            g=np.convolve(np.pad(s,2,mode='edge'),np.ones(5)/5,'valid');under=np.flatnonzero(g<bed+7);end=under[0] if len(under) else m
            low=np.minimum.accumulate(g[:end]);up=np.flatnonzero(g[:end]>low+6);end=up[0] if len(up) else end      # something else began
            a=36                                    # a footstep is heel, sole and scrape: about a third of a second by itself
            if end<a+5:
                if len(under) and end==under[0] and s[0]-bed>36:r.append((.3,i))      # all gone by the time the step is over, and we could have heard it
                continue
            if end-a<10 and not len(under):continue
            t=np.arange(a,end)/FPS;L=10*np.log10(np.maximum(10**(s[a:end]/10)-10**(bed/10),1e-9));k=np.polyfit(t,L,1)[0]
            if end-a<45 and k>-9:continue           # too short a look to call it a long ring
            r.append((float(np.clip(-60/min(-1.5,k),.15,30)),i))
        out.append(r)
    return out
def look(p):
    """Everything about one place that does not depend on words."""
    b=p.b;p.hits=[i for i in hits(b,p.on) if not p.on[max(0,i-5):i+25].any()];D=decays(b,p.hits);p.decays=D
    def f(r):                                      # a fall too slow to measure is another sound going on, not the room
        g=[x[0] for x in r if x[0]<20];return float(np.percentile(g,55)) if len(g)>=max(4,.6*len(r)) else None
    p.rings=f(D[2]) or f(D[1]) or f(D[0])          # the top band is the least buried, and the most exact
    q=~p.on;L=db(b.m);p.quietfrac=float(q.mean());Q=q if q.sum()>100 else np.ones(b.n,bool)
    p.bed=np.percentile(L[Q],20,axis=0);p.typical=np.percentile(L[Q],65,axis=0)
    pw=10**(p.typical/10);p.bright=float(np.exp((pw*AW*np.log(MID)).sum()/(pw*AW).sum()))
    c=b.c[Q].sum(0);pp=b.p[Q].sum(0);p.wide=1-abs(c)/np.sqrt(pp[:,0]*pp[:,1]+1e-20);p.bedloud=float(np.percentile(b.loud[Q],20));p.size=size(p.rings)
    return p
def size(t):return 'cannot tell' if t is None else 'dry or small' if t<.7 else 'hall' if t<1.6 else 'cathedral' if t<4 else 'huge, rings on'
def pieces(p,secs=4,parts=5):
    """The parts with nobody speaking, cut into short pieces. Each piece knows which fifth of the place it came from,
    so a test piece is never judged by its own neighbours."""
    b=p.b;q=np.flatnonzero(~p.on);n=int(secs*FPS);L=db(b.m);X=[];H=np.array(p.hits,int);G=[]
    e=db(np.stack([b.m[:,w].sum(1) for w in WB],1));low=np.percentile(e[q],15,axis=0) if len(q) else 0;R=[(i,np.log2(t)) for t,i in p.decays[2]]
    for a in range(0,len(q)-n+1,n):
        f=q[a:a+n];bed=np.percentile(L[f],20,axis=0);top=np.percentile(L[f],85,axis=0);h=H[(H>=f[0])&(H<=f[-1])];t=[]
        for i in h:
            pk=e[i:i+6].max(0);z=[np.where((v:=e[min(b.n-1,i+int(x*FPS))])>low+6,v-pk,np.nan) for x in TAIL];t.append(np.concatenate(z))
        t=np.nanmean(t,0) if t else np.full(len(TAIL)*3,np.nan);r=[x for i,x in R if f[0]<=i<=f[-1]]
        c=b.c[f].sum(0);pp=b.p[f].sum(0);w=1-abs(c)/np.sqrt(pp[:,0]*pp[:,1]+1e-20)
        X.append(dict(echo=np.concatenate([t,[np.median(r)*8 if r else np.nan]]),around=np.concatenate([bed,top,[np.std(b.loud[f])],[w[k].mean()*20 for k in WB]])))
        G.append(min(parts-1,int((a+n/2)/len(q)*parts)))
    return X,G
def whereami(P,secs=4):
    """Guess the place of each piece from the rest. Returns a table of what was guessed. Differences an ear would miss
    (about 1.5 dB) are treated as no difference."""
    X=[];y=[];g=[]
    for k,p in enumerate(P):
        a,b=pieces(p,secs)
        for v,h in zip(a,b):X.append(np.concatenate([v['echo'],v['around']]));y.append(k);g.append(h)
    n=len(P);T=np.zeros((n,n),int)
    if not X:return T
    X=np.array(X,float);y=np.array(y);g=np.array(g)
    for h in range(5):
        tr,te=g!=h,g==h
        if not te.any():continue
        # every place counts the same, however long it is
        ks=[k for k in range(n) if (tr&(y==k)).sum()>=2]
        if len(ks)<2:continue
        med=np.array([np.nanmedian([np.nanmean(X[tr&(y==k),j]) if np.isfinite(X[tr&(y==k),j]).any() else np.nan for k in ks]) if np.isfinite(X[tr,j]).any() else 0 for j in range(X.shape[1])])
        Z=np.where(np.isfinite(X),X,med);M=np.array([Z[tr&(y==k)].mean(0) for k in ks])
        C=np.mean([np.cov(Z[tr&(y==k)].T,bias=True) for k in ks],0);d=np.diag(C)
        C=.55*C+.45*np.diag(d)+np.eye(len(d))*(1.5**2+.15*d.mean());iC=np.linalg.inv(C)
        for i in np.flatnonzero(te):
            if y[i] not in ks:continue
            q=((Z[i]-M)@iC*(Z[i]-M)).sum(1);T[y[i],ks[int(np.argmin(q))]]+=1
    return T
def score(T):
    """Share right, each place counting the same, and what pure guessing would get."""
    s=T.sum(1);ok=s>0;return float((np.diag(T)[ok]/s[ok]).mean()) if ok.any() else 0,1/max(1,ok.sum())
def alike(P):
    """How far apart two places sound, in steps an ear can just tell. Under 2 is as good as the same."""
    F=[]
    for p in P:
        r=[np.log(max(.4,p.rings))/np.log(1.25) if p.rings else np.nan];F.append((np.array(r),p.bed/3,p.typical/3,p.wide*6))
    n=len(P);A=np.zeros((n,n));E=np.zeros((n,n))
    rms=lambda v:float(np.sqrt(np.nanmean(v**2))) if np.isfinite(v).any() else 0
    for i in range(n):
        for j in range(n):
            a,b=F[i],F[j];e=rms(a[0]-b[0]);E[i,j]=e if np.isfinite(a[0]-b[0]).any() else np.nan;A[i,j]=np.sqrt(np.nansum([e**2,rms(a[1]-b[1])**2,rms(a[2]-b[2])**2]))
    return A,E
