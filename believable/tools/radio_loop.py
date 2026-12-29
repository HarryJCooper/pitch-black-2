"""Finds a stretch of 75 to 100 s whose start and end sit at the same place in the music, evens it out, and joins it into a clean loop."""
import sys,glob,numpy as np,soundfile as sf
sys.path.insert(0,'rad')
import radio_radio as R
from radio_radio import rms,band
from scipy.signal import stft,butter,sosfiltfilt,resample_poly
SR=32000
def feats(x):
    f,t,Z=stft(x,SR,nperseg=4096,noverlap=4096-800);A=np.abs(Z);m=(f>110)&(f<3500);pc=(np.round(12*np.log2(f[m]/440))%12).astype(int)   # 25 ms steps
    C=np.zeros((12,A.shape[1]));np.add.at(C,pc,A[m]);C/=C.sum(0)+1e-6;L=np.log(A[m]+1e-4)
    B=np.array([b.mean(0) for b in np.array_split(L,24)]);B=B-B.mean(1,keepdims=True)
    fl=np.maximum(np.diff(np.log(A[m]+1e-3),axis=1,prepend=0),0).mean(0);e=20*np.log10(np.sqrt((A[m]**2).mean(0))+1e-6)
    return C,B/B.std(),fl,e
def find(x,lo=75,hi=100,a0=0,a1=None):
    C,B,fl,e=feats(x);n=C.shape[1];F=np.r_[C*12/3,B*.35];F-=F.mean(1,keepdims=True);W=80;best=[]            # looks 2 s either side
    G=np.cumsum(np.c_[np.zeros(len(F)),F],axis=1);on=[i for i in range(W,n-W) if fl[i]==fl[i-12:i+13].max() and fl[i]>np.percentile(fl,85)]
    if len(on)>420:on=sorted(sorted(on,key=lambda i:-fl[i])[:420])
    P=np.array([F[:,i-W:i+W:4].ravel() for i in on]);P/=np.linalg.norm(P,axis=1,keepdims=True);S=P@P.T
    for i in range(len(on)):
        for j in range(i+1,len(on)):
            d=(on[j]-on[i])*.025
            if lo<=d<=hi and on[i]*.025>=a0 and(a1 is None or on[j]*.025<=a1):
                q=np.percentile(e[on[i]:on[j]],3)-np.percentile(e[on[i]:on[j]],80);best.append((S[i,j]+.006*max(-30,q),S[i,j],on[i]*.025,on[j]*.025,q,abs(e[on[i]]-e[on[j]])))
    best.sort(reverse=True);return best
def align(x,a,b):                                  # nudges the end so both joins line up on the wave
    a=int(a*SR);b=int(b*SR);k=int(.06*SR);u=x[a-k:a+k];r=range(-int(.05*SR),int(.05*SR),8);c=[(u*x[b+d-k:b+d+k]).sum()/np.sqrt((x[b+d-k:b+d+k]**2).sum()+1e-9) for d in r]
    d=list(r)[int(np.argmax(c))];return a,b+d,max(c)/np.sqrt((u**2).sum())
def join(x,a,b,pre=.045):
    p=int(pre*SR);a-=int(.02*SR);b-=int(.02*SR);y=x[a:b].copy();w=np.sin(np.linspace(0,np.pi/2,p));y[-p:]=y[-p:]*w[::-1]+x[a-p:a]*w;return y
if __name__=='__main__':
    for g in sys.argv[1:]:
        f=glob.glob('rad/src/'+g);assert len(f)==1,f
        x=R.load(f[0]);b=find(x);print(g,round(len(x)/SR),[tuple(float(round(v,2)) for v in q) for q in b[:3]])
