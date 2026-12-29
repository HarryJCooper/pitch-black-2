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
# A water pump: a motor's hum, water rushing through it, and two pistons that never land quite evenly. Whole cycles, so it loops.
n=sr*12;t=np.arange(n)/sr;y=band(n,150,420,4)*.55+band(n,700,2600,2)*.16+sum(a*np.sin(2*np.pi*f*t+p) for f,a,p in((98,.20,0),(147,.14,1),(196.5,.10,2)));throb=np.zeros(n)
for i in range(30):
    at=(i*.4+r.normal(0,.014))*sr;m=int(.32*sr);u=np.arange(m)/sr;put(throb,np.minimum(1,u/.03)*np.exp(-u/.10),at);put(y,np.sin(2*np.pi*(72+(9 if i%2 else 0)+30*np.exp(-u/.02))*u)*np.exp(-u/.07)*.8,at)
y*=.55+.6*throb;write(O/'pump.wav',sr,(y/abs(y).max()*.36*32767).astype('<i2'))
# A crowd a long way off: this version's own voices, twenty deep, so no word can be made out.
import subprocess
n=sr*20;y=np.zeros(n);T=sorted((Path(__file__).parents[1]/'voice/ready').glob('*.flac'));L=[f for f in T if f.stem[0] in'bdew' and '_' in f.stem]
for i in range(110):
    f=L[int(r.integers(len(L)))];x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ar',str(int(sr*r.uniform(.84,1.2))),'-ac','1','-f','f32le','-'],capture_output=True,check=True).stdout,'<f4').astype(float)
    if len(x)<sr*.6:continue
    x=x[:n]/x.std();put(y,x*r.uniform(.3,1),r.uniform(0,n))
b,a=butter(1,[180/(sr/2),2600/(sr/2)],'band');y=np.tile(y,2);y=lfilter(b,a,y)[n:]
write(O/'crowd.wav',sr,(y/abs(y).max()*.55*32767).astype('<i2'))
# A pail filling: a rush of water whose note climbs as it fills, and bubbles, no two alike.
n=int(sr*2.6);t=np.arange(n)/sr;rush=r.standard_normal(n);y=np.zeros(n);k=1024;w=np.hanning(2*k)
for i in range(0,n-2*k,k):
    f=np.fft.rfftfreq(2*k,1/sr);c=520+620*(i/n)**1.4;y[i:i+2*k]+=np.fft.irfft(np.fft.rfft(rush[i:i+2*k])*(np.exp(-((f-c)/(c*.42))**2)+.22*np.exp(-((f-2900)/1500)**2)))*w
y/=y.std()
for a in r.uniform(.1,2.35,150):
    m=int(.03*sr);u=np.arange(m)/sr;f=r.uniform(500,1900);put(y,np.sin(2*np.pi*(f*u+f*4*u*u))*np.exp(-u/.007)*r.uniform(.4,2),a*sr)
y*=np.minimum(1,t/.12)*np.minimum(1,(2.6-t)/.35);write(O/'pour.wav',sr,(y/abs(y).max()*.55*32767).astype('<i2'))
# Water going over the lip of a tank and down a deep hole: a hollow roar with slow gulps in it. Whole cycles, so it loops.
n=sr*15;t=np.arange(n)/sr;y=band(n,55,150)*.8+band(n,210,330,8)*.45+band(n,500,1100,3)*.12
for a in np.sort(r.uniform(0,15,34)):
    d=r.uniform(.12,.3);m=int(d*sr);u=np.arange(m)/sr;f=r.uniform(95,190);put(y,np.sin(2*np.pi*(f*u+f*.9*u*u/d))*np.sin(np.pi*u/d)**1.5*r.uniform(.9,2.6),a*sr)
write(O/'weir.wav',sr,(y/abs(y).max()*.55*32767).astype('<i2'))
# A stone in the air: a small flutter of wind, no tail.
n=sr*2;t=np.arange(n)/sr;y=band(n,900,3400,3)*(.5+.5*np.sin(2*np.pi*23*t+1.1*np.sin(2*np.pi*3*t)))**1.4+band(n,300,700,3)*.3
write(O/'whirr.wav',sr,(y/abs(y).max()*.5*32767).astype('<i2'))
# A man whistling on his round, not thinking about it: a slow tune in a minor key, a bit flat, with breath in it. Ends where it began.
beat=.46;tune=[(9,2),(12,1),(11,1),(9,2),(4,2),(5,1),(7,1),(9,3),(None,2),(9,2),(12,1),(14,1),(16,2),(12,2),(11,1),(9,1),(8,3),(None,2),(4,1),(8,1),(9,2),(11,2),(12,1),(11,1),(9,2),(8,2),(9,4),(None,4)]
n=int(sum(b for _,b in tune)*beat*sr);pitch=np.zeros(n);loud=np.zeros(n);a=0;last=9
for k,b in tune:
    m=int(b*beat*sr);m=min(m,n-a);u=np.arange(m)/sr
    if k is None:pitch[a:a+m]=last
    else:
        pitch[a:a+m]=k+(last-k)*np.exp(-u/.035)+.16*np.sin(2*np.pi*5.4*u)*np.minimum(1,np.maximum(0,u-.25)/.3)-.12*np.exp(-u/.09)
        loud[a:a+m]=np.minimum(1,u/.045)*np.minimum(1,np.maximum(0,(m/sr-.04-u))/.07)*(.8+.2*np.cos(np.pi*u/(m/sr)));last=k
    a+=m
f=523.25*2**(pitch/12)*(1+.003*np.cumsum(r.standard_normal(n))/np.sqrt(n));ph=2*np.pi*np.cumsum(f)/sr;air=band(n,900,5000,3)
y=loud*(np.sin(ph)+.07*np.sin(2*ph)+.02*np.sin(3*ph))*(1+.05*band(n,2,14))+loud*air*np.sin(ph)*.05+loud**.5*air*.018
write(O/'whistle.wav',sr,(y/abs(y).max()*.6*32767).astype('<i2'))
# An oil lamp on a long chain: a soft hiss, a low flame note, loose glass ticking.
n=sr*13;t=np.arange(n)/sr;y=band(n,1500,5200,2)*.16+band(n,180,420,4)*.4*(1+.4*np.sin(2*np.pi*4*t/13))+.18*np.sin(2*np.pi*620*t)*(1+.4*np.sin(2*np.pi*9*t/13))
for a in np.sort(r.uniform(0,13,26)):
    m=int(.08*sr);u=np.arange(m)/sr;f=r.uniform(3100,4300);put(y,(np.sin(2*np.pi*f*u)+.5*np.sin(2*np.pi*f*1.52*u))*np.exp(-u/.014)*r.uniform(.3,1.1),a*sr)
write(O/'censer.wav',sr,(y/abs(y).max()*.5*32767).astype('<i2'))
# Rain starting on a glass roof: single drops you could count, each pane with its own note, two roofs that never match. Then the same rain on a street.
q=np.random.default_rng(29)
for name,secs,rate in(('skylight',15,5.5),('skylight2',13,4.5)):
    n=sr*secs;y=np.zeros(n);panes=q.uniform(1700,3600,9)
    for a in q.uniform(0,secs,int(rate*secs)):
        f=q.choice(panes)*q.uniform(.985,1.015);m=int(.06*sr);u=np.arange(m)/sr;d=q.uniform(.004,.011)
        k=np.sin(2*np.pi*f*u)*np.exp(-u/d)+.5*np.sin(2*np.pi*f*1.61*u)*np.exp(-u/d*1.6)+.5*q.standard_normal(m)*np.exp(-u/.0012)
        put(y,k*np.minimum(1,u/.0003)*10**(q.uniform(-16,0)/20),a*sr)
    write(O/f'{name}.wav',sr,(y/abs(y).max()*.6*32767).astype('<i2'))
n=sr*14;y=np.zeros(n)
for a in q.uniform(0,14,14*420):
    m=int(.012*sr);u=np.arange(m)/sr;put(y,np.sin(2*np.pi*q.uniform(600,2900)*u)*np.minimum(1,u/.0006)*np.exp(-u/q.uniform(.0012,.004))*10**(q.uniform(-26,0)/20),a*sr)
write(O/'drizzle.wav',sr,(y/abs(y).max()*.6*32767).astype('<i2'))
# Water in a brick gutter, close by: a thin run with a hollow gulp in it now and then, and never the same gulp twice.
q=np.random.default_rng(31);n=sr*17;y=np.zeros(n)
for a in q.uniform(0,17,17*46):
    d=q.uniform(.006,.03);m=int(d*6*sr);u=np.arange(m)/sr;f=q.uniform(420,1500);put(y,np.sin(2*np.pi*f*(u+q.uniform(1,5)*u*u))*np.minimum(1,u/.002)*np.exp(-u/d)*10**(q.uniform(-22,-4)/20),a*sr)
for a in np.sort(q.uniform(0,17,15)):
    for j in range(int(q.integers(2,6))):
        d=q.uniform(.035,.08);m=int(d*sr);u=np.arange(m)/sr;f=q.uniform(170,380);put(y,np.sin(2*np.pi*f*(u+2.4*u*u/d))*np.sin(np.pi*u/d)**1.3*q.uniform(.5,1.1),(a+j*q.uniform(.06,.13))*sr)
write(O/'gutter.wav',sr,(y/abs(y).max()*.6*32767).astype('<i2'))
# A bored man humming under his breath: seven slow notes and a sniff of breath, in the chest, no words. It is what tells you which way he faces.
q=np.random.default_rng(37);n=sr*13;t=np.arange(n)/sr;y=np.zeros(n);at=.3
for k,(semi,long) in enumerate(((0,.9),(3,.7),(5,1.2),(3,.6),(0,1.5),(-2,.8),(0,2.0),(5,.8),(3,.7),(0,1.7))):
    m=int(long*sr);u=np.arange(m)/sr;f=118*2**(semi/12)*(1+.006*np.sin(2*np.pi*4.7*u+k)*np.minimum(1,u/.4));ph=2*np.pi*np.cumsum(f)/sr
    v=sum(np.sin(h*ph)*a for h,a in((1,1),(2,.8),(3,.55),(4,.34),(5,.26),(6,.2),(8,.12),(10,.08),(13,.05)))+.05*band(m,900,4200,2)
    put(y,v*np.minimum(1,u/.09)*np.minimum(1,(long-u)/.16)*q.uniform(.75,1),at*sr);at+=long+(.28 if k in(4,6) else .05)
write(O/'humtune.wav',sr,(y/abs(y).max()*.6*32767).astype('<i2'))
# Everything in the overflow goes down one great plughole. A hollow note with water turning in it, once round a second, and it swallows as it turns.
q=np.random.default_rng(53);n=sr*17;t=np.arange(n)/sr;hz=np.fft.rfftfreq(n,1/sr);y=np.zeros(n);turn=2*np.pi*17/17*t
for f,a,w in((147,1,7),(196,.55,8),(311,.5,11),(523,.22,16)):
    v=np.fft.irfft(np.fft.rfft(q.standard_normal(n))*np.exp(-((hz-f)/w)**2),n);y+=a*v/v.std()*(.55+.45*np.sin(turn+f))
y+=.22*band(n,500,1900,4)*(.4+.6*np.sin(turn+1.1)**2);y/=y.std()
for k in range(17):
    for j in range(int(q.integers(2,5))):
        d=q.uniform(.05,.12);m=int(d*sr);u=np.arange(m)/sr;f=q.uniform(210,430);put(y,np.sin(2*np.pi*f*(u+2.1*u*u/d))*np.sin(np.pi*u/d)**1.2*q.uniform(1.6,3.4),(k+.28+j*q.uniform(.08,.14)+q.uniform(-.03,.03))*sr)
write(O/'plughole.wav',sr,(y/abs(y).max()*.6*32767).astype('<i2'))
