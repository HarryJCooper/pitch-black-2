"""Can a machine tell our rooms from real ones?   python3 real/tell.py ENGINE_ROOT LIBRARY OLD_ROOMS OUT [--score-only]
For every indoor recording the engine is asked for a room of the same size, distance and length of ring, at push 0 (as in life).
A small model then learns from one half of the places what gives ours away, and is tested on places it has never met.
50 means it is guessing: ours pass for real. 100 means it always knows.
The same model is also asked to tell one real set of recordings from the others, because microphones differ too: that is the mark to beat.
LIBRARY is the folder build.py makes. Its kept-back half is never listed place by place, so nobody can tune on it."""
import sys,os,json,subprocess,numpy as np,soundfile as sf,warnings
from pathlib import Path
warnings.filterwarnings('ignore')
A=[a for a in sys.argv[1:] if a[0]!='-'];ROOT,LIB,OLD,OUT=[os.path.abspath(a) for a in A[:4]];only='--score-only' in sys.argv
sys.path.insert(0,ROOT+'/realism');from measure import band,T,B
os.makedirs(OUT,exist_ok=True);rng=np.random.default_rng(1)
# rooms whose size nobody published get a likely one for their kind: width, length, height
LIKELY={'church':(12,30,12),'concert hall':(12,22,9),'panelled hall':(11,22,9),'stone hall':(9,25,10),'lecture hall':(14,18,6),'classroom':(6,9,3),'small meeting room':(4.5,7,2.8),'corridors and rooms, round corners':(6,9,3),
 'atrium and stairs':(12,20,9),'tunnel':(6,300,4.5),'long stone vault':(5,80,3),'mine':(2,40,2),'stone passage tomb':(2,12,2.5),'stone dome':(16,16,36),'small stone tower':(3,3,5),'deep hard hall':(12,24,14),'sports hall':(18,33,9),'empty factory':(15,40,6),'stairs':(3,6,9)}
def cases():
    X=[]
    for half in('tuning','kept-back'):
        S={}
        for r in json.load(open(f'{LIB}/{half}/index.json')):
            if r["set"]=="arni":continue # came later: leaving it out keeps new scores comparable with old ones
            if r['kind'].startswith('outdoors') or 'doorway' in r['kind']:continue
            g='ecirs' if r['set']=='ecirs' else r['space'];S.setdefault(g,[]).append(r)
        for g,R in S.items():
            for i in np.unique(np.linspace(0,len(R)-1,min(8,len(R))).astype(int)):
                r=R[i];d=r.get('size');d=d if isinstance(d,list) else None
                if not d:
                    d=LIKELY.get(r['kind'],(6,9,3))
                    if r.get('volume') and r['kind']!='tunnel':k=(r['volume']/np.prod(d))**(1/3);d=[v*k for v in d]
                X.append(dict(f=f"{LIB}/{r['file']}",half=half,space=g,set=r['set'],size=[float(v) for v in d],dist=r.get('distance')))
    dims={'corridor':(2.2,30,2.7),'hallway':(2.4,20,2.7),'toilet':(2,2.4,2.7),'stair':(3.2,6,10),'office':(3,4.5,2.7),'kitchen':(3.5,5,2.7),'lounge':(6,8,2.8),'lecture':(8,10,3.2),'meeting':(4,5.5,2.7),'chapel':(12.5,17,14.4),'church':(12,30,12),'brahms':(7.7,18.3,5.5),'concerthall':(15,28,10),'theatre':(14,20,8)}
    for f in sorted(Path(OLD).glob('*.wav')):
        if 'aachen' in f.stem:continue
        d=next(v for k,v in dims.items() if k in f.stem);X.append(dict(f=str(f),half='tuning',space=f.stem.rsplit('_',1)[0] if 'cremona' in f.stem or 'ears' in f.stem else f.stem,set='aalto' if 'building' in f.stem else 'cremona' if 'cremona' in f.stem else 'detmold',size=list(d),dist=None))
    return X
def load(f):
    x,sr=sf.read(f);x=x if x.ndim==2 else x[:,None]
    if sr!=48000:
        from scipy.signal import resample_poly;x=resample_poly(x,48000,sr)
    p=(x**2).sum(1);return x[max(0,int(np.argmax(p>.1*p.max()))-48):]
BB=[250,500,1000,2000,4000]
def marks(x,sr=48000):
    """what a room does, leaving out anything a loudspeaker or a microphone could be blamed for: no levels, no colour, nothing after the noise begins"""
    i0=48;o={};y={f:band(x[:,0],f,sr) for f in BB}
    for f in BB:
        e=y[f][i0:]**2;t2=T(e,sr);t0=T(e,sr,-1,-10)
        o[f'bend{f}']=np.log(t0/t2) if t0>0 and t2>0 else np.nan          # early against late decay
        w=int(.005*sr);m=np.convolve(e,np.ones(w)/w,'valid')[::w][:400];n=np.median(m[-20:]);k=np.arange(len(m))*.005;use=(k>.05)&(m>8*n)&(m>m.max()*1e-5)
        if use.sum()>12:
            l=10*np.log10(m[use]+1e-30);r=l-np.polyval(np.polyfit(k[use],l,2),k[use]);o[f'rough{f}']=r.std();o[f'skew{f}']=float(np.mean(r**3)/r.std()**3)
        else:o[f'rough{f}']=o[f'skew{f}']=np.nan
        tot=e[int(.003*sr):int(.2*sr)].sum()+1e-30
        if f>=500:
            for a,b in((3,8),(8,15),(15,30),(30,60)):o[f'early{a}_{f}']=10*np.log10(e[int(a*sr/1e3):int(b*sr/1e3)].sum()/tot+1e-6)
    z=sum(y[f]/np.sqrt((y[f][i0+int(.003*sr):i0+int(.2*sr)]**2).mean()+1e-30) for f in BB)[i0:]
    for a,b in((4,12),(12,25),(25,50),(50,100),(100,200)):
        s=z[int(a*sr/1e3):int(b*sr/1e3)];h=np.sqrt(np.convolve(s**2,np.ones(192)/192,'same')+1e-20);q=s/h;o[f'thick{a}']=float(np.mean(abs(q)>1)/.3173);o[f'spiky{a}']=np.log(float(np.mean(s**4)/np.mean(s**2)**2))
    s=z[int(.02*sr):int(.3*sr)];s=s/np.sqrt(np.convolve(s**2,np.ones(2400)/2400,'same')+1e-20);n=len(s);r=np.fft.irfft(abs(np.fft.rfft(s,2*n))**2)[:n];r=r/r[0]
    for a,b in((3,9),(9,30),(30,90)):o[f'repeat{a}']=float(abs(r[int(a*sr/1e3):int(b*sr/1e3)]).max())
    return o
def ours(X):
    P={}
    for i,c in enumerate(X):
        x=load(c['f']);w,l,h=c['size'];last=[]
        for f in B:
            t=T((band(x,f,48000)[48:]**2).sum(1),48000);last.append(t)
        v=np.array(last);ok=np.isfinite(v)&(v>.05)&(v<15);v=np.interp(range(9),np.flatnonzero(ok),v[ok]);c['T']=v[4];d=c['dist'] or .3*np.hypot(w,l)*rng.uniform(.5,1.3);d=float(np.clip(d,.6,.85*np.hypot(w,l)))
        a=np.arctan2(w,l)*rng.uniform(.3,.9);dx,dz=min(d*np.sin(a),w-.8),0;dz=min(np.sqrt(max(.1,d*d-dx*dx)),l-1);x0=(w-dx)*rng.uniform(.35,.65);z0=(l-dz)*rng.uniform(.3,.6)
        P[f'c{i:03d}']=dict(world=dict(rooms=dict(r=dict(x=[0,w],z=[0,l],high=h,wall='plaster' if w*l*h<400 else 'stone',floor='wood',lasts=[float(min(12,q)) for q in v]))),**{'from':dict(x=x0,z=z0,y=1.5)},ear=dict(x=x0+dx,z=z0+dz,h=0),push=0,secs=float(np.clip(v.max()*1.1,1.5,8)))
    json.dump(P,open(OUT+'/places.json','w'));subprocess.run(['node',steady(ROOT,OUT),OUT+'/places.json',OUT+'/ours'],check=True,env={**os.environ,'ROOT':ROOT},stdout=subprocess.DEVNULL)
def model():
    from sklearn.pipeline import make_pipeline;from sklearn.impute import SimpleImputer;from sklearn.ensemble import ExtraTreesClassifier
    return make_pipeline(SimpleImputer(),ExtraTreesClassifier(400,min_samples_leaf=3,class_weight='balanced',random_state=0,n_jobs=4))
def auc(y,p,w=None):
    from sklearn.metrics import roc_auc_score;return 100*roc_auc_score(y,p,sample_weight=w)
def even(S):
    S=np.array(S);n={s:(S==s).sum() for s in set(S)};return np.array([1/n[s] for s in S])
def steady(root,out):
    """The engine tells its sound thread about the walls by message, and a render faster than life can begin before they land: the same
    place then comes out a little different each time. So the render waits a moment first. Engines from 2.12 do this themselves."""
    s=open(root+'/realism/ir.cjs').read();a='await c.startRendering()';i=s.index(a)
    if 'suspend(.005)' not in s:s=s[:i]+'await(c.suspend(.005).then(()=>setTimeout(()=>c.resume(),60)),c.startRendering())'+s[i+len(a):]
    f=root+'/realism/ir-steady.cjs';open(f,'w').write(s);return f
def main():
    from sklearn.model_selection import GroupKFold
    X=cases();ours(X);R=[marks(load(c['f'])) for c in X];O=[marks(load(f'{OUT}/ours/c{i:03d}.wav')) for i in range(len(X))];K=list(R[0]);R=np.array([[r[k] for k in K] for r in R]);O=np.array([[r[k] for k in K] for r in O]);R[~np.isfinite(R)]=np.nan;O[~np.isfinite(O)]=np.nan
    half=np.array([c['half'] for c in X]);sp=np.array([c['space'] for c in X]);st=np.array([c['set'] for c in X]);np.savez(OUT+'/marks.npz',R=R,O=O,K=K,half=half,sp=sp,st=st)
    def cv(D,y,g):
        p=np.zeros(len(y))
        for a,b in GroupKFold(min(8,len(set(g)))).split(D,y,g):m=model();m.fit(D[a],y[a],extratreesclassifier__sample_weight=even(g[a]));p[b]=m.predict_proba(D[b])[:,1]
        return auc(y,p,even(g))
    t=half=='tuning';D=np.r_[R,O];y=np.r_[np.zeros(len(R)),np.ones(len(O))];g=np.r_[sp,sp];tt=np.r_[t,t];m=model();m.fit(D[tt],y[tt],extratreesclassifier__sample_weight=even(g[tt]));kept=auc(y[~tt],m.predict_proba(D[~tt])[:,1],even(g[~tt]))
    # which real set a real recording came from: every set against the rest, tested on places it has not met, so only sets of several places can be asked
    ref={}
    for s in set(st):
        a=st==s
        if len(set(sp[a]))>=3:ref[s]=cv(R,a.astype(float),sp)
    print(f'{len(X)} recordings, {len(set(sp))} places. 50 is a guess, 100 is certain.\nKEPT BACK: told apart {kept:.0f}');print(f"tuning: told apart {cv(D[tt],y[tt],g[tt]):.0f}");print('one real set from the others: '+', '.join(f'{k} {v:.0f}' for k,v in ref.items()))
    if not only:
        print('\nwhat gives ours away (tuning places only): how well each mark does alone, real middle and spread, ours')
        L=[];w=even(sp[t])
        for j,k in enumerate(K):
            a,b=R[t][:,j],O[t][:,j];ok=np.isfinite(a)&np.isfinite(b)
            if ok.sum()>10:v=auc(np.r_[np.zeros(ok.sum()),np.ones(ok.sum())],np.r_[a[ok],b[ok]],np.r_[w[ok],w[ok]]);L.append((abs(v-50)+50,k,np.median(a[ok]),a[ok].std(),np.median(b[ok])))
        for v,k,a,s,b in sorted(L)[::-1][:24]:print(f'{k:12s}{v:5.0f}  real {a:7.2f} ±{s:.2f}   ours {b:7.2f}')
    json.dump(dict(kept=kept,reference=ref),open(OUT+'/tell.json','w'))
main()
