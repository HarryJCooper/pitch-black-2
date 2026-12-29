"""Takes birds, wind and hiss out from under one bell strike, without adding anything.
A struck bell only ever dies away, so in each narrow band anything that gets louder again after the blow is not the bell. The gain is only ever turned down, never up."""
import numpy as np
from scipy.signal import stft,istft
from scipy.ndimage import uniform_filter1d,minimum_filter1d
R=48000
def strike(x,at,end,rate=1.,rise=4.,tail=.8,pre=.004):
    a=int((at-pre)*R);y=x[max(0,a):int(end*R)].copy();n=4096;h=512
    f,t,Z=stft(y,R,nperseg=n,noverlap=n-h);E=20*np.log10(abs(Z)+1e-9);S=uniform_filter1d(E,9,axis=1);k0=int(.35*R/h)
    lim=np.minimum.accumulate(np.where(np.arange(E.shape[1])[None]<k0,200,S),1)+rise          # may never climb back above where it has been
    q=np.sort(E,1)[:,:max(3,E.shape[1]//12)].mean(1)                                            # each band's quietest: the air, not the bell
    G=np.minimum(0,lim-E)
    peak=S[:,2:k0].max(1);ring=(peak-q)>14                                                      # bands where the bell never stood clear of the air fade with the blow
    G=G-np.clip((q[:,None]+7-S)*1.5,0,24)*(np.arange(E.shape[1])[None]>k0//2)
    G[~ring]-=np.clip((t[None]-.15)/.5,0,1)*18
    G=np.maximum(uniform_filter1d(uniform_filter1d(G,3,axis=0),5,axis=1),-40)
    _,z=istft(Z*10**(G/20),R,nperseg=n,noverlap=n-h);z=z[:len(y)]
    m=int(tail*R);z[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;z[:int(.002*R)]*=np.linspace(0,1,int(.002*R))
    if rate!=1:
        import librosa;z=librosa.resample(z,orig_sr=R,target_sr=int(R/rate))
    return z
