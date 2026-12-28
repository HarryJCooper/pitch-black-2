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
# A gas lamp singing to itself: one high note, and a little one underneath. Whole cycles, so it loops.
n=sr*8;t=np.arange(n)/sr;lamp=sum(a*np.sin(2*np.pi*f*t+p)*(1+m*np.sin(2*np.pi*w*t)) for f,a,p,m,w in((1318,.34,0,.25,.5),(1320.5,.2,1,.3,.375),(659,.22,2,.35,.25),(2637,.07,0,.6,.625)))
hiss=np.fft.irfft(np.fft.rfft(r.standard_normal(n))*np.exp(-((np.fft.rfftfreq(n,1/sr)-3800)/1500)**2),n);lamp+=hiss/abs(hiss).max()*.10
write(O/'lamp.wav',sr,(lamp/abs(lamp).max()*.6*32767).astype('<i2'))
# A pocket watch, five beats a second.
w=np.zeros(sr*4)
for i in range(20):
    k=click(3300 if i%2 else 2700,0,.0022,1.4,3)[:2400];a=int(i*sr*.2);w[a:a+len(k)]+=k*(1 if i%2 else .75)
write(O/'watch.wav',sr,(w/abs(w).max()*.6*32767).astype('<i2'))
# Wind in a telegraph wire: a note made of noise, rising and falling with the gusts.
n=sr*12;t=np.arange(n)/sr;hz=np.fft.rfftfreq(n,1/sr);wire=0
for f,a,w in((392,1,1/12),(588,.5,2/12),(784,.4,3/12)):
    y=np.fft.irfft(np.fft.rfft(r.standard_normal(n))*np.exp(-((hz-f)/5)**2),n);wire+=a*y/abs(y).max()*(.55+.45*np.sin(2*np.pi*w*t+f))
write(O/'wire.wav',sr,(wire/abs(wire).max()*.6*32767).astype('<i2'))
