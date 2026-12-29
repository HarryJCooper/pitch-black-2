"""Makes the sounds that tell one warden from another, and all of them from you: whistling, humming, a pail, a trolley, a radio, heavy breathing. And moving air, for the way on.
  python stealth/tools/make_people.py OUTDIR        (build.py runs it)"""
import numpy as np,sys
from pathlib import Path
from scipy.io.wavfile import write
sr=48000;O=Path(sys.argv[1]);O.mkdir(parents=True,exist_ok=True);r=np.random.default_rng(71)
def band(n,lo,hi,slope=6):
    h=np.fft.rfftfreq(n,1/sr)+1e-3;g=1/(1+(lo/h)**slope)/(1+(h/hi)**slope);y=np.fft.irfft(np.fft.rfft(r.standard_normal(n))*g,n);return y/y.std()
def save(k,y,top=.6):write(O/f'{k}.wav',sr,(y/abs(y).max()*top*32767).astype('<i2'))
def whistle(tune,beat,root,slur=.035,vib=.16,trill=None):
    n=int((sum(b for _,b in tune)*beat+.12)*sr);p=np.zeros(n);l=np.zeros(n);a=0;last=next(k for k,_ in tune if k is not None)
    for i,(k,b) in enumerate(tune):
        m=min(int(b*beat*r.uniform(.94,1.07)*sr),n-a);u=np.arange(m)/sr
        if k is None:p[a:a+m]=last
        else:
            p[a:a+m]=k+(last-k)*np.exp(-u/slur)+vib*np.sin(2*np.pi*5.6*u)*np.clip((u-.2)/.3,0,1)-.15*np.exp(-u/.08)+(2*(np.sin(2*np.pi*9*u)>0) if i==trill else 0)
            l[a:a+m]=np.minimum(1,u/.03)*np.clip((m/sr-.03-u)/.05,0,1)*r.uniform(.75,1);last=k
        a+=m
    f=root*2**(p/12)*(1+.003*np.cumsum(r.standard_normal(n))/np.sqrt(n));ph=2*np.pi*np.cumsum(f)/sr
    return l*(np.sin(ph)+.07*np.sin(2*ph)+.02*np.sin(3*ph))*(1+.05*band(n,2,14))+l*band(n,900,5000,3)*np.sin(ph)*.06+l**.5*band(n,900,5000,3)*.02
# Dunn whistles a bouncing tune, quick, never the same way twice, and loses his place in it.
J=[[(0,1),(4,1),(7,1),(4,1),(9,2),(7,2),(5,1),(4,1),(2,3)],[(7,1),(7,.5),(9,.5),(11,1),(12,2),(None,.5),(12,.5),(11,.5),(9,.5),(7,3)],[(0,.5),(2,.5),(4,1),(4,1),(5,.5),(4,.5),(2,1),(None,.6),(2,.5),(4,.5),(0,3)],[(12,1.5),(11,.5),(9,1),(7,1),(None,1),(4,1),(5,.5),(6,.5),(7,3)],[(4,1),(None,.4),(4,1),(None,.8),(4,.5),(5,.5),(7,1),(9,1),(12,3)],[(7,2),(4,2),(0,1),(2,1),(4,1),(None,.5),(2,.4),(1,1.6)]]
for i,q in enumerate(J):save(f'wha{i}',whistle(q,.27,784,trill={1:4,4:8}.get(i)))
# The slow one, in a minor key, a bit flat.
M=[[(9,2),(12,1),(11,1),(9,2),(4,3)],[(5,1),(7,1),(9,3),(None,1),(9,2),(8,2)],[(12,1),(14,1),(16,2),(12,2),(11,1),(9,3)],[(4,1),(8,1),(9,2),(11,2),(12,1),(11,1),(9,4)],[(9,1),(8,1),(9,4),(None,1),(4,3)]]
for i,q in enumerate(M):save(f'whb{i}',whistle(q,.43,494))
# Humming through the nose.
def hum(notes,root):
    y=np.zeros(int((sum(b for _,b in notes)+.8)*sr));at=.1
    for k,(s,long) in enumerate(notes):
        m=int(long*sr);u=np.arange(m)/sr;ph=2*np.pi*np.cumsum(root*2**(s/12)*(1+.006*np.sin(2*np.pi*4.7*u+k)*np.minimum(1,u/.4)))/sr
        v=sum(np.sin(h*ph)*a for h,a in((1,1),(2,.8),(3,.55),(4,.34),(5,.26),(6,.2),(8,.12),(10,.08),(13,.05)))+.05*band(m,900,4200,2);a=int(at*sr);y[a:a+m]+=v*np.minimum(1,u/.07)*np.clip((long-u)/.14,0,1)*r.uniform(.75,1);at+=long+.04
    return y[:int((at+.1)*sr)]
for i,q in enumerate([[(0,.9),(3,.6),(5,1.1),(3,.5),(0,1.4)],[(-2,.7),(0,1.2),(5,.7),(7,1.3)],[(7,.5),(5,.5),(3,.5),(5,.5),(0,1.7)],[(0,.4),(0,.4),(3,.8),(-2,.6),(0,1.8)]]):save(f'huma{i}',hum(q,118))
# A pail swinging from a hand: a thin squeak of the handle, never the same length, and the bail touching the rim.
for i in range(5):
    d=r.uniform(.16,.3);n=int(.42*sr);u=np.arange(n)/sr;f0=r.uniform(1050,1250);f=f0*(1+.34*np.sin(np.pi*np.clip(u/d,0,1))**1.4)+18*np.cumsum(r.standard_normal(n))/np.sqrt(n);ph=2*np.pi*np.cumsum(f)/sr
    y=np.tanh(2.2*np.sin(ph)+.9*np.sin(2.01*ph))*np.sin(np.pi*np.clip(u/d,0,1))**.7*(1+.4*np.sin(2*np.pi*r.uniform(46,70)*u))
    for j in range(2):
        a=int(r.uniform(.05,.3)*sr);v=u[:n-a];y[a:]+=np.exp(-v/.03)*(np.sin(2*np.pi*3350*v)+.5*np.sin(2*np.pi*5120*v))*r.uniform(.25,.5)
    save(f'pail{i}',y)
# A trolley with one bad wheel: rumble, and a dry chirp each time it comes round. Whole turns, so it loops.
T=9;n=sr*T;t=np.arange(n)/sr;y=band(n,60,240,4)*.35+band(n,900,2600,3)*.06;turns=12
for k in range(turns):
    a=int((k+r.uniform(-.06,.06)+.1)*T/turns*sr);d=r.uniform(.15,.24);m=int(d*sr);u=np.arange(m)/sr;ph=2*np.pi*np.cumsum(r.uniform(1850,2050)*(1-.22*u/d))/sr
    y[np.arange(a,a+m)%n]+=np.tanh(1.8*np.sin(ph))*np.sin(np.pi*u/d)**.6*1.1
    b=(a+int(T/turns*.55*sr))%n;m=int(.05*sr);u=np.arange(m)/sr;y[np.arange(b,b+m)%n]+=np.exp(-u/.011)*np.sin(2*np.pi*310*u)*1.2
save('trolley',y)
# A radio on somebody's belt: squelch, a voice too broken up to follow, squelch.
for i,secs in enumerate((1.3,1.9,1.1,2.3)):
    n=int(secs*sr);u=np.arange(n)/sr;s=np.repeat(r.uniform(0,1,int(secs*6)+2),sr//6)[:n];s=np.convolve(s,np.hanning(3001)/1500,'same')
    f=np.cumsum(r.uniform(105,150)*(1+.18*np.sin(2*np.pi*.9*u+i)+.1*s))/sr;src=np.sign(np.sin(2*np.pi*f))*.5+.25*band(n,300,3000)
    h=np.fft.rfftfreq(n,1/sr);Y=0
    for k,(c,w) in enumerate(((560,120),(1240,160),(2300,240))):
        v=np.fft.irfft(np.fft.rfft(src)*np.exp(-((h-c)/w)**2),n);Y=Y+v/v.std()*(.5+.5*np.sin(2*np.pi*(2.3+.9*k)*u+k*2+i))
    y=np.tanh(1.6*Y*np.clip(s*1.7-.35,0,1))+.16*band(n,700,3200,4);e=np.zeros(n)
    for a in(0,n-int(.09*sr)):m=int(.09*sr);e[a:a+m]+=band(m,900,3400,4)*np.linspace(1,.5,m)
    save(f'chatter{i}',y*.6*np.clip((u-.1)/.03,0,1)*np.clip((secs-.12-u)/.03,0,1)+e*.7)
# A big man breathing through his nose, slowly. In and out, four breaths that differ, so it loops.
T=17;n=sr*T;y=np.zeros(n);at=.2
for k in range(4):
    for d,lo,hi,g in((1.25+r.uniform(-.1,.2),500,1700,.55),(1.7+r.uniform(-.1,.2),260,950,1)):
        m=int(d*sr);u=np.arange(m)/sr;b=band(m,lo,hi,4)*np.sin(np.pi*(u/d)**.7)**1.5*g*(1+.35*np.sin(2*np.pi*27*u)*(g==1));a=int(at*sr);y[np.arange(a,a+m)%n]+=b;at+=d+.22
    at+=.45
save('snuffle',y)
# Air going out through a gap: two swells with a low whistle of the gap itself in them.
n=int(2.6*sr);u=np.arange(n)/sr;h=np.fft.rfftfreq(n,1/sr);e=np.sin(np.pi*np.clip(u/1.5,0,1))**1.6+.8*np.sin(np.pi*np.clip((u-1.05)/1.5,0,1))**1.6;y=band(n,240,1300,3)*.5*e
for c,w,g in((410,14,1),(620,18,.55),(1010,30,.3)):
    v=np.fft.irfft(np.fft.rfft(r.standard_normal(n))*np.exp(-((h-c)/w)**2),n);y+=v/v.std()*g*e**1.5
save('air',y)

# A walkie-talkie: a rush of static as the other end opens up, a click when it is let go.
def static(secs,env):n=int(secs*sr);u=np.arange(n)/sr;return u,(band(n,900,3600,3)*(1+.5*np.sign(band(n,30,240)))*env(u))
u,y=static(.42,lambda u:np.minimum(1,u/.004)*(.35+.65*np.exp(-u/.07))*np.clip((.42-u)/.03,0,1));y[:240]+=np.sin(2*np.pi*1800*u[:240])*np.exp(-u[:240]/.0012)*5;save('sq_on',y,.5)
u,y=static(.30,lambda u:np.exp(-((u-.05)/.05)**2)*1.0+.8*np.exp(-u/.03));k=int(.17*sr);v=np.arange(len(y)-k)/sr;y[k:]+=np.sin(2*np.pi*1500*v)*np.exp(-v/.0016)*4;save('sq_off',y,.5)

# Wax coming out of an ear: a sticky rub, then the pop as the air gets in.
n=int(.9*sr);u=np.arange(n)/sr;y=band(n,250,2200,3)*.35*np.exp(-((u-.3)/.17)**2)*(1+.8*np.sign(np.sin(2*np.pi*(23+30*u)*u)));k=int(.55*sr);v=np.arange(n-k)/sr
y[k:]+=np.sin(2*np.pi*(190+520*np.exp(-v/.016))*v)*np.exp(-v/.022)*3+band(n-k,1500,6000,3)*np.exp(-v/.006)*.7;save('unwax',y,.6)
# Clicks of the tongue. His is an expert's, short and bright and always the same. Yours starts long and dull and sharpens with use.
def tut(f,ms,noise,seed):
    q=np.random.default_rng(seed);n=int(.06*sr);u=np.arange(n)/sr;e=np.minimum(1,u/.0003)*np.exp(-u/(ms/1000/2.6));h=np.fft.rfftfreq(n,1/sr)
    z=np.fft.irfft(np.fft.rfft(q.standard_normal(n))*np.exp(-((h-f)/(.55*f))**2),n);y=(np.sin(2*np.pi*f*u*(1-1.5*u))+.45*np.sin(2*np.pi*f*1.62*u)+noise*z/z.std())*e;y[-300:]*=np.linspace(1,0,300);return y
save('click_li',tut(3500,3,.5,1),.75)
for i,(f,ms,g) in enumerate(((1800,9,.5),(2300,6,.6),(2900,4,.7))):save(f'click{i}',tut(f,ms,.6,2),g)
