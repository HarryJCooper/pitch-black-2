"""reverb.py for recordings that are cut off before they have died away (UPV_RIR_DB: .34 to .37 s). Ours is cut at the same moment, and how long a room rings is read off the loudness itself, which a cut doesn't bend.
     CUT=.335 python3 real/short.py ENGINE_ROOT ROOMS.json OUT [--push 0]     (the way of the engine thread's rv.py)"""
import os,sys;from pathlib import Path;sys.path.insert(0,str(Path(__file__).parent))
import numpy as np,reverb as R
CUT=float(os.environ.get('CUT','.335'));rd=R.read;last=int(CUT*1000/10)*10-20
def read(f):
    x=rd(f)
    if '/head' in f and '_head/' not in f:return x
    p=abs(x).max(1);k=int(np.argmax(p>.3*p.max()));return x[max(0,k-70):][:int(CUT*48000)]
def one(a):
    f,h=a;x=read(f);m=R.marks(x,h);T=[]
    for q in R.F:
        y=(R.band(x[:,:1],q)**2)[:,0];t=np.arange(40,last,10);e=[10*np.log10(y[70+a*48:70+(a+10)*48].mean()+1e-20) for a in t];T.append(-60/np.polyfit(t/1000,e,1)[0])
    m['T']=np.array(T);return m
R.read=read;R.one=one
if __name__=='__main__':R.main()
