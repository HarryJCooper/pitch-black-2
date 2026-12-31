"""Which lane did the ball come down? Every ping whole, lined up on when it is really heard."""
import sys,json,numpy as np
from scipy.signal import butter,sosfiltfilt
SR=48000;B=[(300,700),(700,1400),(1400,2800),(2800,5600),(5600,11000)];S=[butter(3,b,'bp',fs=SR,output='sos') for b in B];LO=butter(3,[300,1500],'bp',fs=SR,output='sos');J=np.array([1,1,1,1,1,30])
def feats(o):
    x=np.fromfile(o+'.f32','<f4').reshape(-1,2).astype(float);R=json.load(open(o+'.json'));R=R if isinstance(R,list) else R['rows'];D={}
    for r in R:
        if r['what']!='ball':continue
        a0=int((r['at']-.3)*SR);y=x[a0:a0+int(3.4*SR)];h=240;e=(y[:len(y)//h*h]**2).sum(1).reshape(-1,h).mean(1);L=10*np.log10(e+1e-9);rise=np.maximum(0,L[2:]-L[:-2]);P=np.array(r['pings'])
        best=max(np.arange(.1,.4,.005),key=lambda s:sum(rise[max(0,int((s+p)*SR/h)-3):int((s+p)*SR/h)+2].max() for p in P));Q=[]
        for i,p in enumerate(P):
            a=int((best+p-.012)*SR);g=(P[i+1]-p if i+1<len(P) else .13)-.012;z0=y[max(0,a-1200):a+int(g*SR)+1200];f=[]
            for s in S:z=sosfiltfilt(s,z0,axis=0)[1200:-1200];e2=(z**2).sum(0)+1e-14;f.append(10*np.log10(e2[1]/e2[0]))
            z=sosfiltfilt(LO,z0,axis=0)[1200:-1200];n=2*len(z);q=np.fft.irfft(np.fft.rfft(z[:,1],n)*np.conj(np.fft.rfft(z[:,0],n)),n);q=np.r_[q[-48:],q[:49]];f.append((q.argmax()-48)/SR*1e6);Q.append(np.array(f)/J)
        D.setdefault(r['id'],{})[r['x']]=np.array(Q)
    return D
def score(d):
    L=sorted(d);Q=np.stack([d[l] for l in L]);M=np.median(Q,1);st=[np.sqrt(np.mean((b-a)**2)) for a,b in zip(M,M[1:])];n=0;two=0
    for a in range(len(L)):
        for p in range(Q.shape[1]):
            c=[np.sum((Q[a,p]-np.median(np.delete(Q[b],p,0) if a==b else Q[b],0))**2) for b in range(len(L))];k=abs(int(np.argmin(c))-a);n+=k==0;two+=k>1
    side=np.mean([np.sign(np.median(Q[a,p,:5]))==np.sign(L[a]) for a in range(len(L)) if L[a] for p in range(Q.shape[1])]);w=np.sqrt(np.mean((Q-M[:,None])**2))
    return np.median(st),min(st),w,n/(Q.shape[0]*Q.shape[1]),two,side,np.round((M[-1]-M[0])[:5])
if __name__=='__main__':
    A=[feats(o) for o in sys.argv[1:]]
    for k in A[0]:
        print(f'{k:5}'+' | '.join('step %4.1f worst %4.1f wander %4.1f told %3.0f%% two out %d side %3.0f%% span %s'%(s[0],s[1],s[2],100*s[3],s[4],100*s[5],s[6].astype(int)) for s in(score(a[k]) for a in A if k in a)))
