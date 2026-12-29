"""score.py [files kind=...]  Every game sound: like, made, right (does it read as the thing it is meant to be: place among all the kinds), and what the end of it does."""
import json,sys,os,numpy as np,collections
from judge import *
import clap,soundfile as sf
def right(files,kinds):
    ks=list(K);T=np.array(clap.text([f'This is a sound of {K[k][2]}.' for k in ks]));S=A(files)@T.T
    rk=np.argsort(-S,1);return [int(np.where(rk[i]==ks.index(k))[0][0])+1 for i,k in enumerate(kinds)],[K[ks[rk[i][0]]][2] for i in range(len(files))]
def tail(f):
    x,r=sf.read(f);x=x if x.ndim==1 else x.mean(1);n=int(.05*r)
    if len(x)<12*n:return 0
    e=20*np.log10(np.sqrt(np.array([np.mean(x[i:i+n]**2) for i in range(0,len(x)-n,n)]))+1e-7);return round(float(np.median(e[-7:-3])-e.max()))      # level a quarter second before the end
def rows(files,kinds):
    R,H=right(files,kinds);J={k:judge([k]) for k in set(kinds)};o=[]
    for f,k,r,h in zip(files,kinds,R,H):
        X=A([f]);m=float(made(k,X,J[k])[0]) if k in J and len(REAL[k])>=8 else None;l=float(like(k,X)[0]) if len(REAL[k])>=8 else None
        o.append(dict(file=f,kind=k,made=None if m is None else round(m,2),like=None if l is None else round(l),right=r,heard=h,tail=tail(f)))
    return o
def verdict(r):
    if r['made'] is not None and r['made']>.7:return 'FAIL'
    if (r['like'] is not None and r['like']<3) and r['right']>3:return 'FAIL'
    if (r['made'] or 0)>.6 or (r['like'] is not None and r['like']<5) or r['right']>8:return 'weak'
    return 'ok'
if __name__=='__main__':
    F=sorted(O);r=rows(F,[O[f]['kind'] for f in F])
    for q in r:q.update(O[q['file']]);q['verdict']=verdict(q)
    json.dump(r,open('scores.json','w'),indent=0)
    G=collections.defaultdict(list)
    import re
    for q in r:G[(q['kind'],re.sub(r'(_var)?\d+$|_v\d$','',q['name']),q['src'])].append(q)
    print(collections.Counter((q['src'],q['verdict']) for q in r))
    for (k,n,s),q in sorted(G.items(),key=lambda t:(t[0][0],-np.mean([z['made'] or 0 for z in t[1]]))):
        v=collections.Counter(z['verdict'] for z in q);m=[z['made'] for z in q if z['made'] is not None];l=[z['like'] for z in q if z['like'] is not None]
        print(f"{k:12}{n:20}{s:10}x{len(q):<3}{'/'.join(sorted({z['game'] for z in q})):16}{'made %.2f'%np.mean(m) if m else 'made  -  '} like {np.mean(l) if l else -1:3.0f} right {np.median([z['right'] for z in q]):3.0f} {dict(v)} {q[0]['heard'][:34]}")
