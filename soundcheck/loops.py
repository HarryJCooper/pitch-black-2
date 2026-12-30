"""Does a background tick each time it comes round? Two ways to hear it.
  python3 soundcheck/loops.py source ep2|stealth REPO    every looped sound in the game: joins its end to its start just as the game does
  python3 soundcheck/loops.py play FILE [PLACES.json]    a finished recording: a small click that comes back every so many seconds
  python3 soundcheck/loops.py play FILE --every 11.88,12     the same at spacings you know, such as every loop's length: finds much fainter ones
  python3 soundcheck/loops.py test                       made-up beds with and without a tick
source fails a loop that runs past the end of its own file, or whose join is sharper than nearly everything in the sound itself."""
import sys,re,json,os,io,subprocess,numpy as np,soundfile as sf
from scipy.ndimage import median_filter,maximum_filter1d
SR=48000
def sharp(x):
    """How sudden the sound is at each sample, whichever ear: the second difference takes out all that is smooth."""
    return abs(np.diff(x,2,axis=0)).max(1)
def join(x,sr,a,b):
    """x looped from a to b seconds, as a browser does it. The join's sharpness over the sound's own, and how loud it is."""
    n=len(x);i,j=int(a*sr),min(n,int(round(b*sr)));w=int(.05*sr);past=b*sr>n+1
    y=np.r_[x[max(i,j-w):j],x[i:i+w]];m=min(w,j-i);d=sharp(y)[max(0,m-4):m+3].max();own=sharp(x[i:j]);loc=np.median(sharp(y))
    return past,d/(np.percentile(own,99.9)+1e-9),d/(loc+1e-9),20*np.log10(d/(np.sqrt((x**2).mean())+1e-9)+1e-9)
READ="""const fs=require('fs'),vm=require('vm'),[,f]=process.argv,c=vm.createContext({console});c.window=c;c.globalThis=c;c.PB={};
let t=fs.readFileSync(f,'utf8');vm.runInContext(t.replace(/^(const|let|var) (PB|HUSH_DATA)\\b/m,'globalThis.$2'),c);let o=c.PB.loops?{loops:c.PB.loops,index:c.PB.index}:null;
if(!o)for(const k in c)if(c[k]&&c[k].index&&c[k].parts)o=c[k];if(!o)throw Error('no index in '+f+': '+Object.keys(c));console.log(JSON.stringify(o))"""
def clips(game,R):
    S=R if game=='ep2' else R+'/stealth/site';D=json.loads(subprocess.run(['node','-e',READ,S+'/data.js'],capture_output=True,text=True,check=True).stdout)
    if game=='ep2':
        for n,P in D['loops'].items():
            if n in D['index']:k,s,c=D['index'][n];yield n,open(f'{R}/audio/scene{k+1}.flac','rb').read()[s:s+c],P
    else:
        al=b''.join(open(f'{S}/{p}','rb').read() for p in D['parts'])
        for n,v in D['index'].items():
            if len(v)>2 and v[2]:yield n,al[v[0]:v[0]+v[1]],v[2]
def source(game,R):
    bad=0;N=0;whole,seams=False,{}
    if game=='ep2':
        whole='whole ?' in open(R+'/engine.js').read();m=re.search(r'PB\.seams=(\{.*?\})',open(R+'/data.js').read());seams=json.loads(re.sub(r':\.',':0.',m[1])) if m else {}
    for n,b,P in clips(game,R):
        try:x,sr=sf.read(io.BytesIO(b),always_2d=True)
        except Exception as e:print('?',n,str(e)[:60]);continue
        D=len(x)/sr
        if game!='ep2' and not P<D-.02:a,z=0,D
        elif whole and D<.12+P:a,z=0,D             # episode 2 from 1.18.1: a file shorter than its loop repeats end to start
        else:
            a,z=.12,.12+P;w=seams.get(n,0) if whole else 0
            if w:                                  # and from 1.18.2 some have their last moments faded into their first
                W=round(w*sr);i=round(.12*sr);e=min(len(x),round(z*sr));u=((np.arange(W)+1)/(W+1)*np.pi/2)[:,None];x=x.copy();x[e-W:e]=x[e-W:e]*np.cos(u)+x[i:i+W]*np.sin(u);a+=w
        past,own,loc,db=join(x,sr,a,z);N+=1;f=past or (own>1.5 and loc>8 and db>-35);bad+=f
        if f or '--all' in sys.argv:print(('FAIL' if f else 'ok  '),f'{n:26s} file {D:7.3f} s, loops {a:.2f} to {z:.3f}',f'past its end by {(z-D)*1000:.0f} ms' if past else '',f'join {own:.1f} times its sharpest, {loc:.0f} times its usual, {db:.0f} dB from its loudness')
    print(f'{N} loops, {bad} fail')
def alike(x,at):
    """A loop's join is the same click every time. Drips, bells and steps that happen to fall evenly are not. 1 is the same."""
    d=np.diff(x,2,axis=0);W=[];k=SR//1000
    for a in at:
        w=d[max(0,(a-1)*k):(a+3)*k];w=w[:,abs(w).max(0).argmax()];j=int(abs(w).argmax());c=np.zeros(97);u=w[max(0,j-48):j+49];c[max(0,48-j):max(0,48-j)+len(u)]=u;W.append(c/(np.linalg.norm(c)+1e-12))
    return float(np.median([abs(np.dot(p,q)) for p,q in zip(W,W[1:])]))
def ticks(x,lo=2.,hi=40.):
    """Clicks that come back at one fixed spacing. Returns spacing (s), how many in a row, when the first is, and their height over the sound round them."""
    d=sharp(x);k=SR//1000;n=len(d)//k;q=d[:n*k].reshape(n,k).max(1);base=median_filter(q,41)+1e-7;s=q/base
    s=np.where(s==maximum_filter1d(s,31),s,0);t=np.flatnonzero(s>2.8);w=s[t];best=[]
    if len(t)<4:return best
    # every spacing between two clicks, then each likely one followed along the whole stretch
    H=np.zeros(int(hi*1000)+3)
    for i in range(len(t)):
        v=t[i+1:np.searchsorted(t,t[i]+hi*1000)]-t[i];H[v]+=1
    H3=H+np.r_[0,H[:-1]]+np.r_[H[1:],0];H3[:int(lo*1000)]=0;S=set(t.tolist());near=lambda p:next((p+e for e in(0,-1,1,-2,2) if p+e in S),None)
    for P in np.argsort(-H3)[:60]:
        seen=0
        for a in t:
            r=[a];p=a
            while p+2*P<len(q)+P:   # one may be missing, under a step or a voice
                u=near(p+int(P)) or near(p+2*int(P))
                if u is None:break
                r.append(u);p=u
            m=round((r[-1]-r[0])/P)
            if len(r)>=4 and len(r)>seen and len(r)>.6*m:
                seen=len(r);span=r[-1]-r[0];exp=len(t)/len(q)*8  # chance that some click sits in the 5 ms looked at
                if len(t)*60*exp**(len(r)-1)<.01:best.append((len(r),span/m/1000,r[0]/1000,float(min(999,np.median(s[r]))),frozenset(r)))
    out=[];used=set()   # a chain made of clicks already told is the same fault again
    for b in sorted(best,key=lambda b:(-b[0],b[1])):
        if len(b[4]&used)<.4*b[0] and alike(x,sorted(b[4]))>.6:out.append(b[:4])
        used|={p+e for p in b[4] for e in range(-3,4)}
    return out[:4]
def fold(x,P):
    """The sharpest moment that six turns of a loop P seconds long have in common, over the sound round it, and when the first is. Up to 7 is chance, over 9 is a tick."""
    d=sharp(x);n=len(d)//48;q=d[:n*48].reshape(n,48).max(1);s=maximum_filter1d(np.log(np.clip(q/(median_filter(q,41)+2e-5),1e-3,20)),3);k=int(P*1000);c=n//k
    if c<5:return 0,0
    M=np.array([s[round(i*P*1000):][:k] for i in range(c)]);h,i,j=max((lambda m:(m.max(),i,int(m.argmax())))(np.median(M[i:i+6],0)) for i in range(max(1,c-5)));return float(np.exp(h)),i*P+j/1000
def every(j):
    f,a,b,L=j;x,_=sf.read(f,start=int(a*SR),stop=int(b*SR),always_2d=True,dtype='float32');return [(P,*fold(x,P)) for P in L]
def known(f,L):
    from concurrent.futures import ProcessPoolExecutor
    P=json.load(open(re.sub(r'\.\w+$','.places.json',f)));bad=0
    for p,r in zip(P,ProcessPoolExecutor(4).map(every,[(f,p['start'],p['end'],L) for p in P])):
        for e,h,at in r:
            if h>9:bad+=1;t=p['start']+at;print(f"{p['name'][:26]:26s} TICK every {e} s, {h:.0f} times the sound round it, such as {int(t//60)}:{t%60:04.1f}")
        m=max(r,key=lambda v:v[1]);print(f"{p['name'][:26]:26s} strongest {m[1]:.1f} at {m[0]} s")
    print(f'{len(P)} places, {bad} ticks')
def play(f,places=None):
    from concurrent.futures import ProcessPoolExecutor
    places=places or re.sub(r'\.\w+$','.places.json',f);P=json.load(open(places));J=[(f,p['start'],p['end']) for p in P];bad=0
    for p,r in zip(P,ProcessPoolExecutor(4).map(part,J)):
        for n,every,at,h in r:t=p['start']+at;bad+=1;print(f"{p['name'][:26]:26s} a click every {every:6.2f} s, {n} in a row from {int(t//60)}:{t%60:04.1f}, {h:.0f} times the sound round it")
    print(f'{len(P)} places, {bad} regular ticks')
def part(j):
    f,a,b=j;x,_=sf.read(f,start=int(a*SR),stop=int(b*SR),always_2d=True,dtype='float32');return ticks(x)
def test():
    r=np.random.default_rng(1);n=60*SR*3
    y=np.cumsum(r.standard_normal((n,2)),0);y-=np.apply_along_axis(lambda v:np.convolve(v,np.ones(2001)/2001,'same'),0,y);y=y/abs(y).max()*.2;bed=y+r.standard_normal((n,2))*1e-4
    st=bed.copy()
    for t in np.cumsum(r.uniform(.35,.8,250)):st[int(t*SR):int(t*SR)+400]+=(r.standard_normal((400,2))*np.exp(-np.arange(400)/60)[:,None]*.05)[:max(0,n-int(t*SR))]
    for what,x,every in(('a bed',bed,None),('a bed with steps',st,None),('a tick every 11.88 s under steps',st,11.88),('a tick every 5 s',bed,5.)):
        x=x.copy()
        if every:
            for t in np.arange(1.3,179,every):i=int(t*SR);x[i:i+300]+=np.linspace(.02,0,300)[:,None]
        o=ticks(x);ok=not o if every is None else bool(o) and abs(o[0][1]-every)<.01;print('ok ' if ok else 'BAD',what,o[:2])
if __name__=='__main__':
    a=sys.argv
    if a[1]=='test':test()
    elif '--every' in a:known(a[2],[float(v) for v in a[a.index('--every')+1].split(',')])
    elif a[1]=='play':play(a[2],a[3] if len(a)>3 else None)
    else:source(a[2],a[3])
