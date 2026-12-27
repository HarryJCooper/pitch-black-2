"""Can the sounds you must react to be heard as they start?  cues.py <folder> [chapters]
Best rise of any band over the 300 ms before, on the louder ear, in the cue's first 200 ms."""
import json,sys,pathlib,collections,numpy as np
from scipy.signal import butter,sosfilt
W=pathlib.Path(sys.argv[1]);R=48000;B=[(120,500),(500,1500),(1500,4000),(4000,11000)]
skip=('st_','v_','av_','MODE','cloth','good','ok','zin','zout','heart','lw_grit')
for f in sorted(W.glob('log-*.jsonl'),key=lambda p:int(p.stem[4:])):
    c=f.stem[4:]
    if sys.argv[2:] and c not in sys.argv[2:]:continue
    x=np.fromfile(W/f'{c}.pcm','<i2');x=x[:len(x)//2*2].reshape(-1,2).astype(np.float32)/32768
    e=np.stack([10*np.log10((lambda h:(h[:len(h)//480*480].reshape(-1,480,2)**2).mean(1))(sosfilt(butter(3,b,'band',fs=R,output='sos'),x,axis=0))+1e-9) for b in B],2)
    rows=[json.loads(l) for l in f.read_text().splitlines()];d=np.maximum(0,np.diff(e[:,:,2].max(1),prepend=0));k=np.array([r[0] for r in rows if r[1].startswith(('st_','v_'))])
    def sc(o):i=((k-o)*100).astype(int);i=i[(i>2)&(i<len(d)-4)];return np.mean([np.minimum(12,d[i+j]) for j in(0,1,2)])
    off=max(np.arange(-.3,.5,.01),key=sc);out=collections.defaultdict(list);mode='';ms=[(r[0],r[2]) for r in rows if r[1]=='MODE']
    for r in rows:
        if r[1].startswith(skip) or r[7] or r[5] in('bed','music'):continue
        i=int((r[0]-off)*100)
        if i<32 or i+22>len(e):continue
        m=[q for t,q in ms if t<=r[0]+.01];m=m[-1] if m else '';rise=(np.percentile(e[i:i+22],92,axis=0)-np.median(e[i-30:i-1],axis=0)).max();out[(m,r[1].split('_var')[0])].append(rise)
    for (m,n),a in sorted(out.items()):
        if m in('none','skip'):continue
        a=np.array(a);w=(a<6).mean()
        if len(a)>=2 and w>=.34 or a.min()<3:print(f'{c:>2} {m:12} {n:22} {len(a):3} times  rise {np.median(a):4.0f} dB  lost {w:4.0%}')
