"""Makes the few sounds this version adds, from scratch: a tongue click, and the Listener's harder, drier one."""
import numpy as np,sys
from pathlib import Path
from scipy.io.wavfile import write
from scipy.signal import butter,lfilter
sr=48000;O=Path(sys.argv[1]);O.mkdir(parents=True,exist_ok=True);r=np.random.default_rng(4)
def click(f,q,d,n,seed):
    t=np.arange(int(.09*sr))/sr;y=sum(a*np.sin(2*np.pi*f*k*t*(1-.8*t))*np.exp(-t/(d/k**.4)) for k,a in((1,1),(1.72,.5),(2.6,.28)))
    b,a=butter(2,[900/(sr/2),9000/(sr/2)],'band');y+=n*lfilter(b,a,r.standard_normal(len(t)))*np.exp(-t/.0022)*3
    y*=np.minimum(1,t/.0004);y[-400:]*=np.linspace(1,0,400);return y/abs(y).max()*.75
write(O/'click.wav',sr,(click(1450,0,.0060,.7,1)*32767).astype('<i2'))
write(O/'click3.wav',sr,(click(2350,0,.0036,1.0,2)*32767).astype('<i2'))
