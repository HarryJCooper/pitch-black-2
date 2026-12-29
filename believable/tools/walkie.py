"""A voice heard over a walkie-talkie, made from parts of real ones:
  the receiver's hiss and its small speaker: a Motorola GP3688 (stondi, Freesound 235431, CC0)
  the talk button: a Midland CB radio (Guardian2433, Freesound 267459, CC0)
python3 walkie.py voice.wav out.wav   adds: hiss as the receiver opens, the voice inside the hiss, the burst as it closes.  With no arguments: makes the separate sounds."""
import sys,numpy as np,soundfile as sf
from scipy.signal import firwin2,fftconvolve,welch,butter,sosfiltfilt
from bellcheck import load
R=48000;H=load('big/a/235431');H=H-H.mean();f,P=welch(H,R,nperseg=1024);g=np.sqrt(P);ref=g[(f>500)&(f<2500)].mean();g=np.clip(g/ref,0,1.6);g[f>4200]*=.3;g[0]=0
SPK=firwin2(513,f/(R/2),np.r_[g[:-1],0])          # what this handset's speaker lets through, taken from its own hiss
rms=lambda x:np.sqrt((x**2).mean()+1e-12);rng=np.random.default_rng(3)
def hiss(s):n=int(s*R);a=rng.integers(0,max(1,len(H)-n-R//2));y=H[a:a+n].copy();return y/rms(H)
B=load('big/a/267459')
def clicks():
    e=np.sqrt(np.convolve(sosfiltfilt(butter(4,800/(R/2),'high',output='sos'),B)**2,np.ones(96)/96,'same'));o=[];q=e.copy()
    for _ in range(14):
        k=int(q.argmax());y=B[max(0,k-200):k+2600].copy();y=sosfiltfilt(butter(2,150/(R/2),'high',output='sos'),y);y[:60]*=np.linspace(0,1,60);y[-900:]*=np.linspace(1,0,900);o.append(y/abs(y).max());q[max(0,k-7000):k+7000]=0
    return o
C=clicks()
def env(n,a=.002,b=.004):w=np.ones(n);i,j=int(a*R),int(b*R);w[:i]=np.linspace(0,1,i);w[-j:]=np.linspace(1,0,j);return w
def opening(k=0):                                  # receiver wakes: hiss at full for a moment until the caller's signal pushes it down
    n=int((.07+.03*(k%3))*R);return hiss(n/R)*env(n,.001,.012)
def closing(k=0):                                  # caller lets go: full hiss for a fifth of a second, then the receiver shuts off dead
    n=int((.16+.05*(k%3))*R);return hiss(n/R)*env(n,.004,.002)
def voice(v,k=0,quiet=-24):
    v=fftconvolve(v,SPK,'same');e=np.sqrt(np.convolve(v**2,np.ones(960)/960,'same'));top=np.percentile(e,95);g=np.minimum(3.,(top/np.maximum(e,top*.05))**.6);g=np.convolve(g,np.ones(480)/480,'same')  # the radio's own levelling
    v=v*g;v=v/np.percentile(abs(v),99.7);v=np.tanh(1.5*v)/np.tanh(1.5);v=fftconvolve(v,SPK,'same');v/=rms(v[abs(v)>.02*abs(v).max()])
    a,b=opening(k),closing(k);p,q=int(.12*R),int(.10*R);n=p+len(v)+q;y=hiss(n/R)*10**(quiet/20);y[p:p+len(v)]+=v
    return np.r_[a*.55,y*env(n,.01,.002),b*.55]
def put(f,y,top=.6):sf.write(f,(y/abs(y).max()*top).astype(np.float32),R,subtype='PCM_24')
if __name__=='__main__':
    if len(sys.argv)>2:put(sys.argv[2],voice(load(sys.argv[1])))
    else:
        for k in range(3):
            put(f'new/final/talk_button{k}.wav',C[k],.5);put(f'new/final/radio_open{k}.wav',np.r_[C[k][:1800]*.5,opening(k)*.25],.5);put(f'new/final/radio_cut{k}.wav',np.r_[closing(k)*.25,np.zeros(1200),C[k+3]*.35],.5)
        n=int(3.2*R);h=hiss(3.6);x=int(.3*R);z=h[:n].copy();t=np.linspace(0,np.pi/2,x);z[:x]=h[:x]*np.sin(t)+h[n:n+x]*np.cos(t);put('new/final/radio_hiss.wav',z,.5)
