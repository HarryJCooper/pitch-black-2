"""Give the people's heads back their own feet.   python realism/feet.py HEADS_AS_MEASURED OUT
People were measured with their own bodies in the way, so straight below them the treble is 20 to 30 dB down. The player's own footsteps come from there, and the first echo off the floor.
Below 45 degrees down each head turns, step by step, into the KU100 dummy, which has no body, and from 75 degrees down it is the dummy. Everything from 45 degrees down to overhead is as measured."""
import sys,glob,os,numpy as np
EL,AZ,T,N=37,72,128,1024;SRC,OUT=sys.argv[1:3];os.makedirs(OUT,exist_ok=True)
def load(p):
    b=open(p,'rb').read();s=np.frombuffer(b,'<f4',1)[0];return np.frombuffer(b,'<f4',EL*AZ,4).copy(),np.frombuffer(b,'<i2',EL*AZ*T,4+EL*AZ*4).reshape(EL,AZ,T)*float(s)
def least(L): # the shortest filter with this loudness at every pitch
    full=np.concatenate([L,L[...,-2:0:-1]],-1);c=np.fft.ifft(full).real;w=np.zeros(N);w[0]=1;w[1:N//2]=2;w[N//2]=1;return np.fft.ifft(np.exp(np.fft.fft(c*w))).real[...,:T]
log=lambda h:np.log(abs(np.fft.rfft(h,N))+1e-6);el=np.arange(EL)*5-90;k=np.clip((-45-el)/30,0,1);low=k>0
_,D=load(f'{SRC}/D1.bin');fade=np.ones(T);fade[-32:]=np.cos(np.linspace(0,np.pi/2,32))**2
for p in sorted(glob.glob(SRC+'/*.bin')):
    n=os.path.basename(p);d,h=load(p)
    if n[0]=='D':open(f'{OUT}/{n}','wb').write(open(p,'rb').read());continue
    q=k[low][:,None,None];h=h.copy();h[low]=least(log(h[low])*(1-q)+log(D[low])*q)*fade;s=abs(h).max()/32767
    open(f'{OUT}/{n}','wb').write(np.float32([s]).tobytes()+d.astype('<f4').tobytes()+np.round(h/s).astype('<i2').tobytes())
