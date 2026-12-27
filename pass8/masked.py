import json,sys,collections,numpy as np
from scipy.signal import butter,sosfilt
W=sys.argv[1]+'/';B=[(120,500),(500,1500),(1500,4000),(4000,11000)]
for c in sys.argv[2:]:
    x=np.fromfile(W+c+'.pcm','<i2').reshape(-1,2).astype('f4')/32768;R=[json.loads(l) for l in open(W+f'log-{c}.jsonl')]
    e=np.stack([10*np.log10((lambda h:(h[:len(h)//480*480].reshape(-1,480,2)**2).mean(1))(sosfilt(butter(3,b,'band',fs=48000,output='sos'),x,axis=0))+1e-9) for b in B],2)
    d=np.maximum(0,np.diff(e[:,:,2].max(1),prepend=0));k=np.array([r[0] for r in R if r[1].startswith(('st_','v_'))])
    def sc(o):i=((k-o)*100).astype(int);i=i[(i>2)&(i<len(d)-4)];return np.mean([np.minimum(12,d[i+j]) for j in(0,1,2)])
    off=max(np.arange(-.3,.5,.01),key=sc);C=collections.Counter();n=tot=0;speech=0
    for r in R:
        if not r[1].startswith('st_') or 'turn' in r[1]:continue
        i=int((r[0]-off)*100)
        if i<20 or i+12>len(e):continue
        tot+=1;rise=(np.percentile(e[i:i+12],92,axis=0)-np.median(e[i-14:i-1],axis=0)).max()
        if rise<5:
            n+=1;act=[q for q in R if q[1]!='MODE' and not q[1].startswith('st_') and not q[7] and q[0]<=r[0]+.05<q[0]+q[6]]
            if any(q[1].startswith('v_') for q in act):speech+=1
            else:C.update({q[1] for q in act} or {'(only beds)'})
    print(c,'steps',tot,'lost',n,'of which under speech',speech,'| others beside:',C.most_common(7))
