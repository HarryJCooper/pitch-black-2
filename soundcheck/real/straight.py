"""The straight sound over the ring at 1, 4, 8 and 16 kHz, ours against real rooms at the same spots.   python3 real/straight.py ENGINE_REALISM PAIRS.json OUT [OUT2]   (OUT: folders written by real/reverb.py --push 0)"""
import os;os.environ["OPENBLAS_NUM_THREADS"]="1"
import sys,json,numpy as np,soundfile as sf
sys.path.insert(0,sys.argv[1]);from measure import band,T
def two(x,sr):
    x=x if x.ndim==2 else x[:,None];x=x[:,:2];p=(x**2).sum(1);i0=int(np.argmax(p>.1*p.max()));o=[]
    for f in(1000,4000,8000,16000):
        if f*1.2>sr/2:o.append([np.nan]*3);continue
        e=(band(x,f,sr)**2).sum(1);n=np.median(e[-len(e)//10:].reshape(-1)[:len(e)//10//480*480].reshape(-1,480).mean(1)) if len(e)>9600 else 0
        d=e[max(0,i0-120):i0+120].sum();r=e[i0+480:].sum()-n*(len(e)-i0-480)
        o.append([T(e[max(0,i0):],sr),T(e[i0+480:],sr),10*np.log10(d/max(r,1e-20))])
    return np.array(o)
J=json.load(open(sys.argv[2]));B=os.path.dirname(sys.argv[2]);O=sys.argv[3:];E=[]
for n,r in J.items():
    M=np.array([[two(*sf.read(f"{B}/{q['file']}"))[:,2]]+[two(*sf.read(f"{o}/w/{n}~{i}.wav"))[:,2] for o in O] for i,q in enumerate(r['spots'])]);d=np.nanmedian(M[:,1:]-M[:,:1],0);E.append(d);print(n.ljust(24),' | '.join(str(np.round(v,1)) for v in d))
V=np.array(E);print('miss with 1 kHz taken off, 4 8 16:',' | '.join(str(np.round(np.nanmean(abs(V[:,k]-V[:,k,:1]),0)[1:],1)) for k in range(len(O))))
