"""How far footsteps rise out of the background, by chapter and floor.  steps.py <folder> [chapters]"""
import json,sys,pathlib,collections,numpy as np
from scipy.signal import butter,sosfilt
W=pathlib.Path(sys.argv[1]);R=48000
for f in sorted(W.glob('log-*.jsonl'),key=lambda p:int(p.stem[4:])):
    c=f.stem[4:]
    if sys.argv[2:] and c not in sys.argv[2:]:continue
    x=np.fromfile(W/f'{c}.pcm','<i2');x=x[:len(x)//2*2].reshape(-1,2).astype(np.float32)/32768;h=sosfilt(butter(4,[1000,8000],'band',fs=R,output='sos'),x,axis=0)
    e=10*np.log10((h[:len(h)//480*480].reshape(-1,480,2)**2).mean(1)+1e-10);d=np.maximum(0,np.diff(e.max(1),prepend=0));rows=[json.loads(l) for l in f.read_text().splitlines()]
    st=[r for r in rows if r[1].startswith('st_')];k=np.array([r[0] for r in rows if r[1].startswith(('st_','v_'))])
    if len(st)<5:continue
    def sc(o):i=((k-o)*100).astype(int);i=i[(i>2)&(i<len(d)-4)];return np.mean([np.minimum(12,d[i+j]) for j in(0,1,2)])
    off=max(np.arange(-.3,.4,.01),key=sc);out=collections.defaultdict(list)
    for r in st:
        i=int((r[0]-off)*100)
        if i<12 or i+8>len(e):continue
        s=0 if r[2]<0 else 1;bg=[q[1] for q in rows if q[1]!='MODE' and q[7] and q[0]<r[0]]
        out[r[1][3:-1]].append((e[i:i+7,s].max()-np.median(e[i-9:i-1,s]),np.median(e[i-9:i-1,s]),r[0],r[4]))
    for n,a in out.items():
        q=np.array(a);weak=q[q[:,0]<5];print(f'{c:>2} {n:11} {len(q):3} steps rise {np.median(q[:,0]):4.0f} dB, under 5 dB: {len(weak)/len(q):4.0%}  background {np.median(q[:,1]):.0f}  weak at {[int(t) for t in weak[:,2][::max(1,len(weak)//8)]][:9]}')
