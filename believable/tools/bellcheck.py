"""What makes a bell a bell: how long it rings, how its notes are spaced, whether each dies at its own rate, how much sits above and below."""
import sys,numpy as np,soundfile as sf,librosa
from scipy.signal import stft
def load(f):
    x,r=sf.read(f,always_2d=True);x=x.mean(1);return librosa.resample(x,orig_sr=r,target_sr=48000) if r!=48000 else x
def strike(x,R=48000):
    """the loudest strike with the longest clear run after it"""
    e=np.sqrt(np.convolve(x**2,np.ones(2400)/2400,'same'))[::480];d=20*np.log10(e+1e-7);on=[i for i in range(10,len(d)-20) if d[i+8]-d[i-6]>5 and d[i+8]>d.max()-9]
    s=[];[s.append(i) for i in on if not s or i-s[-1]>30];s.append(len(d));b=max(range(len(s)-1),key=lambda k:s[k+1]-s[k]) if len(s)>1 else None
    return (0,len(x)) if b is None else (max(0,(s[b]-4)*480),min(len(x),(s[b+1]-8)*480))
def look(x,R=48000):
    a,b=strike(x);y=x[a:b];n=8192;f,t,Z=stft(y,R,nperseg=n,noverlap=n-1024);P=20*np.log10(abs(Z)+1e-9);A=P[:,4:40].mean(1);nf=P[:,-10:].mean(1)
    pk=[i for i in range(8,len(f)-3) if A[i]==A[i-3:i+4].max() and A[i]>A.max()-35 and f[i]<9000 and A[i]-np.median(A[max(0,i-20):i+20])>12];pk=sorted(pk,key=lambda i:-A[i])[:12];T=[]
    for i in pk:
        c=P[i-1:i+2].max(0);k=np.arange(len(c));top=int(c[:20].argmax());fl=c[-8:].mean();m=(k>top+4)&(c>fl+6)
        if m.sum()>12:s=np.polyfit(t[m],c[m],1);T.append((round(f[i]),round(A[i]-A.max()),round(-60/s[0],1) if s[0]<0 else 99))
    S=abs(np.fft.rfft(y))**2;h=np.fft.rfftfreq(len(y),1/R);tot=S.sum()
    e=np.sqrt(np.convolve(y**2,np.ones(2400)/2400,'same'))[::480];d=20*np.log10(e+1e-9)
    return dict(secs=round(len(y)/R,1),drop=round(d.max()-d[-12:-6].mean()),hi=round(10*np.log10(S[h>4000].sum()/tot+1e-12)),lo=round(10*np.log10(S[h<200].sum()/tot+1e-12)),partials=sorted(T))
if __name__=='__main__':
    for f in sys.argv[1:]:
        try:print(f.split('/')[-1],look(load(f)),flush=True)
        except Exception as e:print(f,'ERR',e)
