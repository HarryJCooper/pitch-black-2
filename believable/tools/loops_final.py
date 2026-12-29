"""Renders the chosen loops, then puts each through the same check as the sound it replaces."""
import json,sys,numpy as np,soundfile as sf
from loops_make import *
PICK={'gust':'45642','draught':'327771','pump':'253628','washdrum':'384119','turbine':'31571','rain_street':'398739','rain_glass':'236292','gutter':'398742','weir':'179361','plughole':'382646','water_run':'398960','drip':'433887','watch':'418216','crowd':'266191'}
OLD={r['name']:r for r in json.load(open('scores.json')) if r['game'] in('follow',)};OLD.update({r['name']:r for r in json.load(open('scores.json')) if r['name'] not in OLD})
B=np.array(clap.text(['The sound of '+b+'.' for b in BAD]));out={}
for n,i in PICK.items():
    k,a,b,secs,_,rep=T[n];c=cuts(i,secs)
    if not c:print(n,i,'too short');continue
    J=judge([k]);best=None
    for q in c:
        z=join(q[5],secs);X=clap.audio([door(z)]);m=float(made(k,X,J)[0]);l=float(like(k,X,C[i]['uploader'])[0])
        if best is None or m-.004*l+.02*q[1]<best[0]:best=(m-.004*l+.02*q[1],m,l,z,q)
    _,m,l,z,q=best;jn=np.concatenate([z[-2400:],z[:2400]]);e=20*np.log10(np.sqrt((jn[2300:2500]**2).mean())/np.sqrt((z**2).mean())+1e-9)
    z=z/abs(z).max()*.6;sf.write(f'new/final/{n}.wav',z.astype(np.float32),R,subtype='PCM_24')
    o=[OLD[r] for r in rep.split(',') if r in OLD]
    print(f"{n} {i} {C[i]['uploader']}: {len(z)/R:.1f}s made {m:.2f} like {l:.0f} swing {q[1]:.1f} | old "+'; '.join(f"{r['name']} made {r['made']:.2f} like {r['like']}" for r in o),flush=True)
    out[n]=dict(id=i,at=q[4]/R,secs=len(z)/R,made=m,like=l,replaces=rep)
json.dump(out,open('new/final/loops.json','w'),indent=1)
