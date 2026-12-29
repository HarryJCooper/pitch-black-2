"""Cuts the cart, whistle, valve, ratchet, safe dial, straining timber and hand on a shoulder."""
import sys,subprocess,numpy as np,soundfile as sf,json,os
from scipy.signal import butter,sosfiltfilt,resample_poly
R=48000;OUT='new/seven/';META={}
def load(i):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'big/a/{i}','-f','f32le','-ac','1','-ar','48000','-'],capture_output=True).stdout,np.float32).astype(float)
def hp(x,f):return sosfiltfilt(butter(2,f,'high',fs=R,output='sos'),x)
def lp(x,f):return sosfiltfilt(butter(2,f,'low',fs=R,output='sos'),x)
def slow(x,r):return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
def fade(x,a,b):
    x=x.copy();a=int(a*R);b=int(b*R);x[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2;x[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2;return x
def save(n,x,ids,edit,pk=.7):
    x=x/abs(x).max()*pk;sf.write(OUT+n+'.wav',x,R,subtype='PCM_16');META[n]=dict(ids=ids if isinstance(ids,list) else[ids],edit=edit,secs=round(len(x)/R,2))
def cut(i,a,b):x=load(i);return x[int(a*R):int(b*R)]
