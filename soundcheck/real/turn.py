"""What distance, turning away and being behind you do to a real voice, against ours, from real people walking (walk.py first).
  python3 real/turn.py ENGINE_ROOT LIBRARY WALK_OUT. Each line is a straight-line fit over every quarter second of speech in the tuning scenes."""
import sys,json,glob,numpy as np,soundfile as sf
src=open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/walk.py').read().replace('\nmain()\n','\n');ROOT_,LIB_,OUT_=sys.argv[1:4];exec(src)
A={'real':[], 'ours':[]};X=[]
for f in sorted(glob.glob(LIB_+'/scenes/tuning/locata_task[35]_*.json')):
    n=f.split('/')[-1][:-5];P=json.load(open(f));x,_=sf.read(f[:-5]+'.flac');d,_=sf.read(f[:-5]+'-dry.flac');y=np.fromfile(f'{OUT_}/ours/{n}.f32','<f4').reshape(-1,2).astype(float)[:len(x)]
    a,b=look(x,d),look(y,d);N=a['gain'].shape[1];t=((np.arange(N)*HOP+W/2)/SR/.05).astype(int);E=[P['ears'][min(i,len(P['ears'])-1)] for i in t];Q=[P['talkers'][0][min(i,len(P['talkers'][0])-1)] for i in t]
    D=np.array([np.hypot(q['x']-e['x'],q['z']-e['z']) for e,q in zip(E,Q)]);off=np.array([np.arctan2(e['x']-q['x'],-(e['z']-q['z']))-q['facing'] for e,q in zip(E,Q)]);side=np.array([np.arctan2(q['x']-e['x'],-(q['z']-e['z']))-e['h'] for e,q in zip(E,Q)])
    X.append(np.stack([20*np.log10(D),np.cos(off),np.cos(side)],1));m=lambda g:g-np.nanmean(g,1,keepdims=True);A['real'].append(m(a['gain']));A['ours'].append(m(b['gain']))
X=np.concatenate(X)
r=np.isfinite(X).all(1);print('spread: distance',np.percentile(10**(X[:,0]/20),[5,50,95]).round(2),'facing cos',np.percentile(X[:,1],[5,50,95]).round(2))
for k,v in A.items():
    G=np.concatenate(v,1);print(k)
    for j,f in enumerate(B):
        ok=np.isfinite(G[j]);M=np.c_[X[ok],np.ones(ok.sum())];c,res,*_=np.linalg.lstsq(M,G[j][ok],rcond=None);s=np.sqrt(((G[j][ok]-M@c)**2).mean());se=np.sqrt(np.diag(np.linalg.inv(M.T@M)))*s*1.5
        print(f'  {f:5d}  per doubling {c[0]*6.02:5.1f} ±{se[0]*6:.1f}   facing you against away {2*c[1]:5.1f} ±{2*se[1]:.1f}   in front of you against behind {2*c[2]:5.1f} ±{2*se[2]:.1f}')
