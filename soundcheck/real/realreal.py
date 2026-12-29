# how often the same test tells one real collection from the other real ones.  realreal.py MARKS.npz  -- prints figures only
import sys,numpy as np,warnings;warnings.filterwarnings('ignore')
from sklearn.pipeline import make_pipeline;from sklearn.impute import SimpleImputer;from sklearn.ensemble import ExtraTreesClassifier;from sklearn.metrics import roc_auc_score;from sklearn.model_selection import GroupKFold
Z=np.load(sys.argv[1],allow_pickle=True);R,O,h,sp,st=[Z[k] for k in('R','O','half','sp','st')];K=h!='tuning'
mk=lambda s=0:make_pipeline(SimpleImputer(),ExtraTreesClassifier(400,min_samples_leaf=3,class_weight='balanced',random_state=s,n_jobs=4))
ev=lambda S:np.array([1/(S==s).sum() for s in S])
def cv(D,y,g,s=0):
    p=np.full(len(y),np.nan)
    for a,b in GroupKFold(min(8,len(set(g)))).split(D,y,g):
        if len(set(y[a]))<2:continue
        m=mk(s);m.fit(D[a],y[a],extratreesclassifier__sample_weight=ev(g[a]));p[b]=m.predict_proba(D[b])[:,1]
    k=~np.isnan(p);return 100*roc_auc_score(y[k],p[k],sample_weight=ev(g[k]))
print('kept-back half: recordings',K.sum(),'places',len(set(sp[K])))
r=[]
for s in sorted(set(st[K])):
    a=K&(st==s);n=len(set(sp[a]))
    if n>=3:
        v=cv(R[K],(st[K]==s).astype(int),sp[K]);r.append(v);print(f'  one real collection from the rest, kept back only ({n} places against {len(set(sp[K]))-n}): {v:.0f}')
# the same shape as our own score: learn on the tuning half, be tested on the kept-back half
for s in sorted(set(st)):
    a=(st==s)&~K;b=(st==s)&K
    if len(set(sp[a]))>=2 and len(set(sp[b]))>=1:
        m=mk();m.fit(R[~K],(st[~K]==s).astype(int),extratreesclassifier__sample_weight=ev(sp[~K]));v=100*roc_auc_score((st[K]==s).astype(int),m.predict_proba(R[K])[:,1],sample_weight=ev(sp[K]));print(f'  learnt on tuning, tested on kept back ({len(set(sp[a]))} and {len(set(sp[b]))} places): {v:.0f}')
# ours, one collection at a time inside the kept-back half, and spread over places
D=np.r_[R,O];y=np.r_[np.zeros(len(R)),np.ones(len(O))];g=np.r_[sp,sp];kk=np.r_[K,K];S=[]
for s in range(3):m=mk(s);m.fit(D[~kk],y[~kk],extratreesclassifier__sample_weight=ev(g[~kk]));S.append(m.predict_proba(D[kk])[:,1])
p=np.mean(S,0);yy=y[kk];gg=g[kk];print('ours from real, kept back: %.0f'%(100*roc_auc_score(yy,p,sample_weight=ev(gg))));rng=np.random.default_rng(0);B=[];U=np.array(sorted(set(gg)))
for _ in range(400):
    q=rng.choice(U,len(U));i=np.concatenate([np.flatnonzero(gg==u) for u in q]);w=np.concatenate([np.full((gg==u).sum(),1/(gg==u).sum()) for u in q]);B.append(100*roc_auc_score(yy[i],p[i],sample_weight=w))
print('  with other places it could have come out %.0f to %.0f'%tuple(np.percentile(B,[5,95])))
