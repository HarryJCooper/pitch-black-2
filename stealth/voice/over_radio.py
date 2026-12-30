"""Puts a dry voice through the walkie-talkie: its speaker, its levelling and its hiss. The game adds the button and the squelch.
  python stealth/voice/over_radio.py HISS.flac [key ...]     reads picks/dry/KEY.flac, writes picks/KEY.flac
HISS is believable/sounds/radio_hiss.flac on the believable-sounds branch (Motorola GP3688 by stondi, Freesound 235431, CC0)."""
import sys,subprocess,numpy as np
from pathlib import Path
from scipy.signal import firwin2,fftconvolve,welch
R=48000;P=Path(__file__).parent/'picks';rms=lambda x:np.sqrt((x**2).mean()+1e-12)
load=lambda f:np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',str(f),'-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
H=load(sys.argv[1]);H-=H.mean();f,p=welch(H,R,nperseg=1024);g=np.sqrt(p);g=np.clip(g/g[(f>500)&(f<2500)].mean(),0,1.6);g[f>5200]*=.5;g=g**.6;g[0]=0
SPK=firwin2(513,f/(R/2),np.r_[g[:-1],0])
for k in sys.argv[2:] or [q.stem for q in (P/'dry').glob('sr_*.flac')]:
    v=fftconvolve(load(P/f'dry/{k}.flac'),SPK,'same');e=np.sqrt(np.convolve(v**2,np.ones(960)/960,'same'));top=np.percentile(e,95);a=np.minimum(3.,(top/np.maximum(e,top*.05))**.6);v=v*np.convolve(a,np.ones(480)/480,'same')
    v/=np.percentile(abs(v),99.7);v=fftconvolve(np.tanh(.9*v)/np.tanh(.9),SPK,'same');v/=rms(v[abs(v)>.02*abs(v).max()]);n=len(v)+R//5;y=np.resize(H,n)/rms(H)*10**(-32/20);y[R//10:R//10+len(v)]+=v;y=y/abs(y).max()*.8
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-c:a','flac','-sample_fmt','s16',str(P/f'{k}.flac')],input=y.astype(np.float32).tobytes(),check=True);print(k,round(n/R,2))
