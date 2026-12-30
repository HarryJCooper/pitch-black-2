"""For behind.cjs: how a talker in sight, round a corner, through a doorway and behind a wall differ by ear.   python3 behind.py OUT [OUT2 ...]"""
import sys,json,os,numpy as np
from scipy.signal import butter,sosfiltfilt
SR=48000;B=[250,1000,4000,8000];S=[butter(3,[f/2**.5,f*2**.5],'band',fs=SR,output='sos') for f in B];K=['plain','corner','door','wall']
def feat(f,d):
    x=np.fromfile(f,'<f4').reshape(-1,2).astype(float);p=(x**2).sum(1);
    if p.max()<=0:return None
    a=int(.02*SR)+int(d/343*SR);o=[]
    for lo,hi in((-.003,.005),(.005,.08),(.08,1.2)):
        for s in S:e=(sosfiltfilt(s,x,axis=0)**2).sum(1);o.append(10*np.log10(e[max(0,a+int(lo*SR)):a+int(hi*SR)].sum()+1e-14))
    return np.array(o)
for O in sys.argv[1:]:
    J=json.load(open(O+'/spots.json'));R=[(q,feat(f"{O}/{q['f']}.f32",q['d'])) for q in J];R=[r for r in R if r[1] is not None];X=np.array([f for _,f in R]);d=np.array([q['d'] for q,_ in R]);k=np.array([K.index(q['kind']) for q,_ in R]);m=np.array([q['map'] for q,_ in R])
    X[:,:4]+=20*np.log10(d)[:,None];all8=10*np.log10(sum(10**(X[:,i:i+4]/10) for i in(0,4)));print(f'\n{O}: {len(R)} spots');ref=np.median(all8[k==0],0)
    for i,n in enumerate(K):
        if (k==i).sum()<3:continue
        v=all8[k==i]-ref;print(f'  {n:7s}{(k==i).sum():4d}  first 80 ms against plain sight, dB at 250 1k 4k 8k:',' '.join(f'{a:6.1f}' for a in np.median(v,0)),'  treble (4k less 1k) %.1f'%np.median(v[:,2]-v[:,1]))
    # told by a listener who has heard the other maps: nearest ten by level in three stretches of time and four bands
    Z=(X-X.mean(0))/X.std(0);D=((Z[:,None]-Z[None])**2).sum(2);C=np.zeros((4,4))
    for i in range(len(Z)):
        D[i,m==m[i]]=1e9;n=np.argsort(D[i])[:10];w=np.array([sum(k[n]==j)/max(1,(k==j).sum()) for j in range(4)]);C[k[i],w.argmax()]+=1
    for i,n in enumerate(K):print(f'  {n:7s} taken for',' '.join(f'{K[j]} {100*C[i,j]/max(1,C[i].sum()):.0f}%' for j in range(4)))
    print('  right %.0f%%, a wall told from the rest %.0f%%'%(100*np.mean([C[i,i]/max(1,C[i].sum()) for i in range(4)]),100*((C[3,3])/max(1,C[3].sum())+(C[:3,:3].sum()/max(1,C[:3].sum())))/2))
