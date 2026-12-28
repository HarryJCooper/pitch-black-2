"""What an impulse response does, band by band. python measure.py FILE.wav..."""
import sys,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
B=[63,125,250,500,1000,2000,4000,8000,16000]
def band(x,f,sr):
    hi=min(f*2**.5,sr*.49);return sosfiltfilt(butter(4,[f/2**.5,hi],'band',fs=sr,output='sos'),x,axis=0)
def T(e,sr,lo=-5,hi=-25):
    """Schroeder decay with the noise floor taken off"""
    n=len(e);w=int(.02*sr);m=e[:n//w*w].reshape(-1,w).mean(1);noise=np.median(m[-max(5,len(m)//10):]);pk=int(np.argmax(m));over=np.flatnonzero(m[pk:]<noise*4+1e-30);end=(pk+(over[0] if len(over) else len(m)-pk))*w
    q=e[:max(end,w*4)];s=np.cumsum(q[::-1])[::-1];s=10*np.log10(s/s[0]+1e-30)
    a=np.flatnonzero(s<lo);b=np.flatnonzero(s<hi)
    if not len(a) or not len(b):
        hi=-15;b=np.flatnonzero(s<hi)
        if not len(a) or not len(b):return np.nan
    a,b=a[0],b[0]
    if b-a<48:return np.nan
    t=np.arange(a,b)/sr;return -60/np.polyfit(t,s[a:b],1)[0]
def density(x,sr,at):
    """Abel & Huang: 1 when the echoes are thick as noise, near 0 for a few separate ones"""
    o=[]
    for t in at:
        i=int(t*sr);h=int(.01*sr);s=x[max(0,i-h):i+h]
        o.append(float(np.mean(np.abs(s)>s.std())/.3173) if len(s)>50 else np.nan)
    return o
def look(x,sr,head=None):
    """head: what the ears did to the direct sound, decibels per octave. Taken back out, to compare with a plain microphone"""
    x=x if x.ndim==2 else x[:,None];p=(x**2).sum(1);i0=int(np.argmax(p>.1*p.max()));out=dict(T=[],drr=[],late=[],iacc=[])
    dur=len(x)/sr;clear=[]
    for j,f in enumerate(B):
        y=band(x,f,sr);e=(y**2).sum(1);w=max(.0025,1.5/f);d=e[max(0,i0-int(w*sr)):i0+int(w*sr)].sum();r=e[i0+int(w*sr):].sum();k=10**(-head[j]/10) if head else 1;first=e[max(0,i0-int(w*sr)):i0+int(.05*sr)].sum()+d*(k-1);d*=k
        if 500<=f<=2000:clear.append(10*np.log10(first/(e[i0+int(.05*sr):].sum()+1e-30)))
        out['T'].append(T(e[i0:],sr));out['drr'].append(10*np.log10(d/r+1e-12));out['late'].append(10*np.log10(e[i0+int(.05*sr):i0+int(.15*sr)].sum()/d+1e-15))
        if x.shape[1]==2:
            s=y[i0+int(.08*sr):i0+int(min(1.,dur-.1)*sr)];L=int(.001*sr);n=np.sqrt((s[:,0]**2).sum()*(s[:,1]**2).sum())+1e-20;out['iacc'].append(max(abs((s[L:len(s)-L,0]*s[L+k:len(s)-L+k,1]).sum()) for k in range(-L,L+1,2))/n)
    m=x[:,0];out['dens']=density(m[i0:],sr,[.015,.025,.04,.06,.1,.2]);out['C50']=float(np.mean(clear))
    return out
f1=lambda v,k=2:' '.join(f'{a:6.{k}f}' for a in v)
if __name__=='__main__':
    print(' '*34,' '.join(f'{b:6d}' for b in B))
    for f in sys.argv[1:]:
        x,sr=sf.read(f);r=look(x,sr);n=f.split('/')[-1][:-4][:32]
        print(f'{n:32s} T',f1(r['T']));print(' '*30,'DRR',f1(r['drr'],1));
        if r['iacc']:print(' '*29,'IACC',f1(r['iacc']))
        print(' '*28,'thick',f1(r['dens']),' C50 %.1f'%r['C50'])

def repeat(x,sr,a=.03,b=.45,lo=500,hi=4000):
    """How alike an echo is to itself a fixed moment later, 8 to 90 ms: 0 not at all, 1 a perfect copy. An even repeat is heard as a buzz or a flutter.
    Among the real rooms the corridors, stairways, halls and churches are all .05 to .12."""
    x=x if x.ndim==2 else x[:,None];p=(x**2).sum(1);i=int(np.argmax(p>.1*p.max()));o=[]
    for c in range(min(2,x.shape[1])):
        y=sosfiltfilt(butter(4,[lo,hi],'band',fs=sr,output='sos'),x[:,c])[i+int(a*sr):i+int(b*sr)];e=np.sqrt(np.convolve(y**2,np.hanning(int(.05*sr)),'same')+1e-20)
        y=np.where(e>e.max()*10**(-45/20),y/e,0);n=len(y);r=np.fft.irfft(abs(np.fft.rfft(y,2*n))**2)[:n];o.append((r/r[0]/(1-np.arange(n)/n))[int(.008*sr):int(.09*sr)])
    w=np.mean(o,0);k=int(np.argmax(w));return float(w[k]),(k+int(.008*sr))/sr*1000
def smear(x,sr,tone=1000):
    """A steady note heard while walking: how much of it has turned into something else, in decibels. -58 with no echoes at all."""
    y=x[sr//2:-sr//2,0];X=abs(np.fft.rfft(y*np.hanning(len(y))))**2;f=np.fft.rfftfreq(len(y),1/sr);m=abs(f-tone)<20;return float(10*np.log10(X[~m&(f>300)&(f<4000)].sum()/X[m].sum()))
