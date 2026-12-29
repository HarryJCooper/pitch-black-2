"""Is it believable?  Two questions about each sound, both answered from real recordings only of the same kind of thing:
  like   how close it is to the nearest real recordings of that thing, as a place among the real ones (50 = as close as the middle real one, under 5 = further out than 95 in 100 real ones)
  made   how much it sounds made rather than recorded (0 to 1), from a judge that never met that kind of thing, or any of our sounds, while learning"""
import json,os,sys,numpy as np
from kinds import K
from sklearn.linear_model import LogisticRegression
E={(os.path.abspath(k) if k.startswith('ours') else k):v for k,v in np.load('emb.npz').items()};C=json.load(open('meta/fsd.json'));P=json.load(open('meta/pick.json'));O=json.load(open('ours.json'))
AI={'keys':['keys-jingling-01'],'steps hard':['footsteps-concrete-03','footsteps-heels-36','footsteps-stairs-36','footsteps-stone-01','marching-footsteps-01'],'steps metal':['boot-step-on-metal-plate-01'],'steps gravel':['footsteps-sand-01'],'steps wet':['mud-squelch-01'],'door':['door-close-01','door-open-01','car-door-opening-and-closing-01','stone-door-grind-02'],'gate':['iron-gate-01'],'creak':['door-creak-01','horror-creak-17'],'knock':['door-knock-01'],'metal':['steel-spike-scrape-01','hammer-01','chisel-01'],'drip':['water-drip-03','water-plop-01'],'stream':['river-ambience-01','river-ambience-05','water-stream-39','faucet-01','flood-water-rush-01','water-swirl-36'],'pour':['water-pour-10','bottle-pour-01'],'rain':['ambience-rain-03'],'wind':['blizzard-wind-01','horror-wind-whisper-04'],'fire':['gentle-fire-crackling-01','distant-bonfire-fire-crackling-01','backlog-adapt-fire-burning'],'steam':['air-hiss-01'],'machine':['factory-machinery-ambience-01','mechanical-engine-39','stone-mill-grinding-01'],'clock':['metronome-ticking-01'],'latch':['door-lock-01','carabiner-gate-click-01','mechanical-lever-36'],'chain':['chainmail-01'],'coins':['coin-dropped-on-wooden-table-01'],'glass':['glass-shatter-01','glass-crack-41','ceramic-plate-breaking-01','pot-break-01'],'crowd':['busy-market-crowd-murmur-walla-01','angry-crowd-01','daily-20260923-hushed-crowd-walla-short','crowd-groan-01'],'breath':['pre-sneeze-intake-01'],'alarm':['mechanical-siren-02'],'train':['subway-train-01'],'paper':['scroll-unroll-01','paper-fabric-crumple-36','paper-fabric-card-flip-06'],'cloth':['bag-rummage-01','bag-rummage-02','paper-fabric-zipper-36'],'rubble':['rock-crumbling-01'],'explosion':['cinematic-boom-01'],'radio':['tape-hiss-01','radio-carrier-lock-01'],'bell':['temple-bell-01'],'small bell':['service-bell-01','door-doorbell-01'],'splash':['rowing-oar-stroke-01']}
AI={k:['fake/ai/'+x+'.mp3' for x in v if 'fake/ai/'+x+'.mp3' in E] for k,v in AI.items()}
REAL={k:[f'real/{i}.wav' for i in P[k]['real'] if f'real/{i}.wav' in E and not (k=='bell' and C[i]['title'].startswith(('bicycle','toy-glock','TUBULAR','BellLittle')))] for k in K}
SYNT={k:[f'real/{i}.wav' for i in P[k]['syn'] if f'real/{i}.wav' in E] for k in K}
# The echo-free set (Zenodo 6974033) is tagged CC BY there but its own LICENSE file says non-commercial, so it is not used at all.


CUT={k:sorted(f for f in E if f.startswith('cutreal/'+k.replace(' ','_').replace('/','-')+'__')) for k in K}
A=lambda L:np.array([E[f] for f in L]) if len(L) else np.zeros((0,512))
def near(x,R,n=5):return np.sort(x@R.T,1)[:,-n:].mean(1)
def like(kind,X,notby=None):
    # notby: leave out everything recorded by this person, so a new pick is never compared with itself
    L=REAL[kind];R=A(L);S=R@R.T;np.fill_diagonal(S,-1)
    # recordings by one person can be the same bell twice, so they don't count as each other's neighbours
    who=[C[f.split('/')[-1][:-4]]['uploader'] if f.startswith('real/') else 'aid'+f.split('/')[-1][:8] for f in REAL[kind]];w=np.array(who);S[w[:,None]==w[None]]=-1
    base=np.sort(np.sort(S,1)[:,-5:].mean(1));Q=R[w!=notby] if notby else R;return 100*np.searchsorted(base,near(X,Q))/len(base)
def judge(skip,use=('ai','syn')):
    X=[];y=[];W=[]
    for k in K:
        if k in skip or len(REAL[k])<8:continue
        R=np.concatenate([A(REAL[k]),A(CUT[k])]);m=R.mean(0);F=A((AI.get(k,[]) if 'ai' in use else [])+(SYNT[k] if 'syn' in use else []))
        X+=[R-m]+([F-m] if len(F) else []);y+=[0]*len(R)+[1]*len(F)
    return LogisticRegression(C=1,class_weight='balanced',max_iter=2000).fit(np.concatenate(X),y)
def made(kind,X,J):return J.predict_proba(X-np.concatenate([A(REAL[kind]),A(CUT[kind])]).mean(0))[:,1]
def auc(a,b):a,b=np.asarray(a),np.asarray(b);return ((b[:,None]>a[None]).mean()+.5*(b[:,None]==a[None]).mean())*100 if len(a) and len(b) else float('nan')
if __name__=='__main__':
    ks=[k for k in K if len(REAL[k])>=8];rl,al,sl,rm,am,sm,ol,om,cl,cm=[[] for _ in range(10)]
    OURS={k:[f for f,v in O.items() if v['kind']==k] for k in ks}
    ol={s:[] for s in('code','model','recording')};om={s:[] for s in ol}
    for k in ks:
        J=judge([k]);R=A(REAL[k]);S=R@R.T
        who=np.array([C[f.split('/')[-1][:-4]]['uploader'] if f.startswith('real/') else 'aid'+f.split('/')[-1][:8] for f in REAL[k]]);S[who[:,None]==who[None]]=-1
        b=np.sort(S,1)[:,-5:].mean(1);rl+=list(100*np.argsort(np.argsort(b))/len(b));rm+=list(made(k,R,J))
        if CUT[k]:
            X=A(CUT[k]);own=[f"real/{f.split('__')[1]}" for f in CUT[k]];cm+=list(made(k,X,J));T=X@R.T
            for i,o in enumerate(own):T[i][who==who[REAL[k].index(o)]]=-1
            cl+=list(100*np.searchsorted(np.sort(b),np.sort(T,1)[:,-5:].mean(1))/len(b))
        if AI.get(k):al+=list(like(k,A(AI[k])));am+=list(made(k,A(AI[k]),J))
        if SYNT[k]:sl+=list(like(k,A(SYNT[k])));sm+=list(made(k,A(SYNT[k]),J))
        for f in OURS[k]:s=O[f]['src'];ol[s].append(like(k,A([f]))[0]);om[s].append(made(k,A([f]),J)[0])
    print('real recordings',len(rl),'| AI-made',len(al),'| tagged as synthetic on Freesound',len(sl))
    print('told from real (50 = guessing, 100 = always):');print('  like: AI',round(auc(-np.array(rl),-np.array(al))),' synthetic-tagged',round(auc(-np.array(rl),-np.array(sl))),{s:round(auc(-np.array(rl),-np.array(v))) for s,v in ol.items()})
    print('  made: AI',round(auc(rm,am)),' synthetic-tagged',round(auc(rm,sm)),{s:round(auc(rm,v)) for s,v in om.items()})
    print('  real ones cut like ours, against uncut real: like',round(auc(-np.array(rl),-np.array(cl))),'made',round(auc(rm,cm)))
    print('  against real ones cut like ours: like',{s:round(auc(-np.array(cl),-np.array(v))) for s,v in list(ol.items())+[('AI',al)]},'made',{s:round(auc(cm,v)) for s,v in list(om.items())+[('AI',am)]})
    for t in(.5,.7,.8,.9):print(f'made over {t}: real cut {100*np.mean(np.array(cm)>t):.0f}%, AI {100*np.mean(np.array(am)>t):.0f}%',{s:round(100*np.mean(np.array(v)>t)) for s,v in om.items()})
    for t in(5,10):print(f'like under {t}: real cut',round(100*np.mean(np.array(cl)<t)),'% real',round(100*np.mean(np.array(rl)<t)),'% AI',round(100*np.mean(np.array(al)<t)),'%',{s:round(100*np.mean(np.array(v)<t)) for s,v in ol.items()})
