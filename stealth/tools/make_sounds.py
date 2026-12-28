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
def band(n,lo,hi,slope=6):
    h=np.fft.rfftfreq(n,1/sr)+1e-3;g=1/(1+(lo/h)**slope)/(1+(h/hi)**slope);y=np.fft.irfft(np.fft.rfft(r.standard_normal(n))*g,n);return y/y.std()
def put(y,k,at):y[np.arange(int(at),int(at)+len(k))%len(y)]+=k          # wraps, so it loops
# A building that has come down and has not finished: a low mutter, slow steel giving way, and grit running out of the cracks.
n=sr*14;t=np.arange(n)/sr;y=band(n,38,110)*.16*(1+.35*np.sin(2*np.pi*3*t/14))
for a,f,d in((.4,88,2.6),(4.9,74,3.1),(9.6,101,2.2),(12.2,68,2.4)):
    m=int(d*sr);u=np.arange(m)/sr;ph=2*np.pi*np.cumsum(f*(1-.16*u/d)*(1+.012*np.sin(2*np.pi*5.3*u)))/sr;stick=.55+.45*np.sign(np.sin(2*np.pi*(17-3*u)*u))*np.exp(-u)
    put(y,sum(np.sin(ph*k)/k**1.1 for k in(1,1.52,2.02))*np.sin(np.pi*u/d)**1.3*stick*.30,a*sr)
for a in np.concatenate([r.uniform(2.6,4.8,46),r.uniform(7.9,9.4,30),r.uniform(0,14,40)]):
    m=int(.02*sr);u=np.arange(m)/sr;put(y,np.sin(2*np.pi*r.uniform(1900,4800)*u)*np.exp(-u/.0022)*r.uniform(.05,.22),a*sr)
write(O/'settle.wav',sr,(y/abs(y).max()*.7*32767).astype('<i2'))
# The big drums: a belt, a heavy thump each time the load falls, the slosh after it, and one squeak a turn.
turn=1.5;n=int(sr*turn*6);t=np.arange(n)/sr;p=(t/turn)%1
y=band(n,60,190)*.10+band(n,420,1300,4)*(.035+.20*np.exp(-((p-.30)/.13)**2))
for i in range(6):
    m=int(.4*sr);u=np.arange(m)/sr;put(y,np.sin(2*np.pi*(62+45*np.exp(-u/.03))*u)*np.exp(-u/.10)*1.0,(i*turn+.12)*sr)
    m=int(.13*sr);u=np.arange(m)/sr;put(y,np.sin(2*np.pi*(1050+900*u+40*np.sin(2*np.pi*38*u))*u)*np.sin(np.pi*u/.13)*.17,(i*turn+1.02)*sr)
write(O/'washdrum.wav',sr,(y/abs(y).max()*.7*32767).astype('<i2'))
# Wind outdoors: a low push and a breathy top that swell together, never the same twice in a gust. Whole cycles, so it loops.
n=sr*16;t=np.arange(n)/sr;swell=.5+.25*np.sin(2*np.pi*t/16)+.16*np.sin(2*np.pi*3*t/16+1)+.09*np.sin(2*np.pi*7*t/16+2.2)
y=band(n,70,240)*(.35+.65*swell)+band(n,300,900)*.5*swell**1.6+band(n,1200,3200,2)*.14*swell**2.4
write(O/'gust.wav',sr,(y/abs(y).max()*.39*32767).astype('<i2'))
