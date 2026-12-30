"""One steady background for each part of the story, used nowhere else in the game.

Everything here is made from noise and sine waves, so there is no recording to credit. Each is a seamless
12 second stereo loop. The aim is that a few seconds of it, with no words and no footsteps, says where you are.
uv run --no-project --python 3.12 --with scipy --with numpy python pass10/airs.py   then pass10/pack.py
"""
import json,subprocess,sys,hashlib
from pathlib import Path
import numpy as np
R=48000;T=12;N=R*T;t=np.arange(N)/R;O=Path(__file__).resolve().parents[1]/'output/airs';O.mkdir(parents=True,exist_ok=True)
hz=np.fft.rfftfreq(N,1/R);rng=None
def noise(lo,hi,tilt=0,edge=.25):
    """Noise that joins up with itself. tilt is dB an octave."""
    f=np.maximum(hz,1);shape=1/(1+(lo/f)**(2/edge))/(1+(f/hi)**(2/edge))*(f/1000)**(tilt/6.02);shape[0]=0
    x=np.fft.irfft(shape*(rng.normal(size=len(hz))+1j*rng.normal(size=len(hz))),N);return x/np.sqrt((x*x).mean())
def slow(lo,hi,depth=1):
    """A wander between 1-depth and 1, moving at lo to hi times a second."""
    x=noise(lo,hi,0,.5);x=np.clip(x/2.2,-1,1)*.5+.5;return 1-depth*x
def tone(f,phase=None):return np.sin(2*np.pi*round(f*T)/T*t+(rng.uniform(0,6.28) if phase is None else phase))
def glide(f):
    """A tone following a curve of frequencies, nudged so the ends meet."""
    c=np.cumsum(f)/R;c*=round(c[-1])/c[-1];return np.sin(2*np.pi*c)
def curve(lo,hi,a=.05,b=.2):x=noise(a,b,0,.5);return lo+(hi-lo)*(np.clip(x/2.2,-1,1)*.5+.5)
def put(y,at,x):
    i=(int(at*R)+np.arange(len(x)))%N;np.add.at(y,i,x)
def ping(f,life,partials=((1,1),),click=0):
    n=int(R*life*6);q=np.arange(n)/R;x=sum(g*np.sin(2*np.pi*f*k*q+rng.uniform(0,6))*np.exp(-q/life*(k**.6)) for k,g in partials)
    if click:x[:240]+=click*rng.normal(size=240)*np.linspace(1,0,240)
    x[:24]*=np.linspace(0,1,24);return x
def burst(lo,hi,life):
    n=int(R*life*6);q=np.arange(n)/R;f=np.fft.rfftfreq(n,1/R);x=np.fft.irfft(np.fft.rfft(rng.normal(size=n))/(1+(lo/np.maximum(f,1))**4)/(1+(f/hi)**4),n)
    return x/np.abs(x).max()*np.exp(-q/life)*np.minimum(1,q/.001)
def pair(l,r):return np.stack([l,r],1)
def around(y,at,x,pan):put(y[:,0],at,x*np.sqrt((1-pan)/2));put(y[:,1],at,x*np.sqrt((1+pan)/2))
def both(f):return pair(f(),f())

def school():     # an old boiler, and its pipes ticking as they warm
    y=both(lambda:.5*noise(40,170,-3)*slow(.1,.3,.4))+pair(*(2*[.5*tone(98)+.3*tone(147)+.2*tone(196.5)]))*slow(.08,.2,.5)[:,None]
    for i in range(17):around(y,rng.uniform(0,T),1.5*rng.uniform(.4,1)*ping(rng.choice([1480,1960,2350]),.035,((1,1),(2.7,.5))),rng.uniform(-.8,.8))
    return y
def rubble():     # a fallen roof still settling: grit running down, and timber taking the weight
    y=both(lambda:.10*noise(3000,9000)*slow(.2,1,.7))
    for _ in range(9):
        a,p,n=rng.uniform(0,T),rng.uniform(-.9,.9),rng.integers(14,42)
        for k in range(n):around(y,a+rng.exponential(.5),rng.uniform(.2,1.3)*burst(900*rng.uniform(.7,2),5200,.006*rng.uniform(.5,2.5)),p+rng.uniform(-.1,.1))
    for a in (1.8,6.1,9.7):
        n=int(1.5*R);q=np.arange(n)/n;f=np.cumsum(70+45*q+14*np.sin(2*np.pi*3*q))/R;around(y,a,1.4*sum(np.sin(2*np.pi*f*k)/k for k in range(1,9))*np.sin(np.pi*q)**2*(.55+.45*np.sin(2*np.pi*23*q)),rng.uniform(-.5,.5))
    return y
def sluice():     # one big slow pump, and water drawn through a grating
    beat=np.maximum(0,np.sin(2*np.pi*15/T*t))**3;y=both(lambda:.9*noise(50,130)*beat+.5*noise(350,1300)*np.roll(beat,int(.33*R))*slow(1,5,.6))
    return y+pair(*(2*[.6*tone(62)*beat]))
def night():      # insects and frogs in the reeds
    y=both(lambda:.05*noise(200,900))
    for f,rate,pan,g in ((4150,2.5,-.8,.5),(4620,2.0,.75,.45),(3780,1.5,.1,.3)):
        for i in range(int(rate*T)):
            for k in range(4):around(y,i/rate+k*.045,g*np.sin(2*np.pi*f*np.arange(1500)/R)*np.hanning(1500),pan)
    for a,p in ((1,-.5),(1.6,-.5),(5.3,.6),(5.9,.6),(6.5,.6),(10,-.4)):
        n=int(.28*R);q=np.arange(n)/R;around(y,a,.8*np.sin(2*np.pi*(410*q+60*q*q))*(np.sin(2*np.pi*34*q)>0)*np.hanning(n),p)
    return y
def rail():       # long rails taking up the strain: the high notes run ahead of the low ones, so every knock down the line arrives as a chirp
    y=pair(*(2*[sum(tone(100*k)*g*slow(.1,.5,.6) for k,g in ((1,.7),(2,.5),(3,.35)))]))*.4
    at=.2
    while at<T:
        d=rng.uniform(.12,.42);n=int(1.1*R);q=np.arange(n)/R;f=330+5200*np.exp(-q/d*2.2);p=rng.uniform(-.9,.9);g=rng.uniform(.4,1)
        around(y,at,g*np.sin(2*np.pi*np.cumsum(f)/R)*np.exp(-q/(d*1.3))*np.minimum(1,q/.002),p);around(y,at+.19,.4*g*np.sin(2*np.pi*np.cumsum(f*.93)/R)*np.exp(-q/d),-p);at+=rng.uniform(.25,1.0)
    return y
def arcade():     # machines nobody is playing, each showing off its own little tune
    y=both(lambda:.03*noise(100,2000));sq=lambda f,d:np.sign(np.sin(2*np.pi*f*np.arange(int(d*R))/R))*np.linspace(1,.2,int(d*R))
    for notes,step,pan,g in (((523,659,784,1047,784,659),.125,-.8,.16),((392,466,587,466),.1875,.8,.14),((196,196,233,175),.375,.15,.2)):
        for i in range(int(T/step)):
            if (i//16)%3!=1:around(y,i*step,g*sq(notes[i%len(notes)],step*.7),pan)
    f=np.fft.rfft(y,axis=0);return np.fft.irfft(f/(1+(hz/2600)[:,None]**4),N,axis=0)
def radio():      # whistles sliding between stations
    y=both(lambda:.10*noise(500,3200)*slow(3,9,.8))
    for i in range(4):
        x=glide(curve(300+250*i,1500+500*i,.08,.35))*slow(.1,.6,1)*.4;p=(-.8,.8,-.3,.4)[i];y+=x[:,None]*np.array([np.sqrt((1-p)/2),np.sqrt((1+p)/2)])
    for _ in range(26):around(y,rng.uniform(0,T),.7*burst(1500,6000,.004),rng.uniform(-1,1))
    return y
def organ():      # a pipe organ somebody left breathing: three low notes and the bellows
    def pipe(f,w):return sum(tone(f*k+(w if k%2 else -w))*g for k,g in ((1,1),(2,.5),(3,.32),(4,.18),(5,.1),(6,.07)))
    y=pair(pipe(73.4,.08)+.8*pipe(110,.08)+.55*pipe(146.8,.17),pipe(73.4,-.08)+.8*pipe(110,-.08)+.55*pipe(146.8,-.17))*(.8+.2*np.sin(2*np.pi*5*t/T*1))[:,None]
    return .5*y+both(lambda:.18*noise(700,3500))*(.5+.5*np.sin(2*np.pi*3*t/T))[:,None]
def clerks():     # tabulators in another room, never stopping
    y=both(lambda:.05*noise(120,700))
    for pan,rate in ((-.7,9),(.65,7),(0,5.5)):
        for i in range(int(rate*T)):
            if rng.random()<.72 and int(i/rate/1.5+pan*3)%4!=3:around(y,i/rate+rng.uniform(-.012,.012),rng.uniform(.4,1)*(burst(1400,4200,.007)+.5*burst(250,700,.012)[:int(R*.042)].sum()*0),pan)
        for a in np.arange(rng.uniform(0,2),T,3):around(y,a,.8*burst(300,1100,.05),pan)
    return y
def turbine():    # blades under water, going round, with one bent
    w=.5+.5*np.sin(2*np.pi*8*t/T);y=pair(.9*noise(180,850)*w**2,.9*noise(180,850)*np.roll(w,R//3)**2)+pair(*(2*[.7*tone(44)+.4*tone(66)]))
    for i in range(8):around(y,i*1.5+.4,1.6*ping(233,.16,((1,1),(2.76,.7),(5.4,.35)),.4),.3)
    return y
def breath():     # a machine breathing for somebody, under a tube light
    c=(t%4)/4;i=np.clip(np.sin(np.pi*c/.38),0,1)*(c<.38);o=np.where(c>.46,np.exp(-(c-.46)*7),0);b=sum(tone(100*k)*.5/k**.35 for k in range(18,46,2))
    y=both(lambda:.8*noise(1300,3800)*i+.9*noise(300,900)*o)+pair(b,b)*.045
    for a in (0,4,8):around(y,a+1.68,1.3*burst(900,3000,.012),.2);around(y,a+3.9,.9*burst(500,1500,.015),-.2)
    return y
def locks():      # dozens of time locks, each at its own speed
    y=pair(*(2*[.22*tone(55)+.1*tone(110)]))
    for n,f,pan in ((36,2300,-.8),(43,1750,.7),(29,2700,.3),(17,1150,-.3),(31,1950,.9),(23,1400,-.9)):
        for i in range(n):around(y,i*T/n,(.9 if i%2 else .65)*ping(f,.006,((1,1),(1.9,.5)),.5),pan)
    return y
def howl():       # air forced along a pipe: it finds one note and leans on it
    def pipe(f):
        x=0
        for k,g in ((1,1),(2,.6),(3,.4),(4,.2)):x=x+g*noise(f*k*.985,f*k*1.015,0,.03)
        return x
    g=slow(.15,.5,.75);y=both(lambda:pipe(187))*g[:,None]+both(lambda:.6*pipe(211))*(1.2-g)[:,None]+both(lambda:.12*noise(2500,7000)*slow(.5,2,.8));return y
def wires():      # wind playing the mast wires, and a loose line tapping the pole
    y=both(lambda:.10*noise(300,1500)*slow(.1,.4,.7))
    for f,p in ((437,-.7),(583,.6),(702,-.2),(874,.8)):
        x=noise(f*.997,f*1.003,0,.02)*slow(.1,.45,1)**1.5*.7;y+=x[:,None]*np.array([np.sqrt((1-p)/2),np.sqrt((1+p)/2)])
    for a in (.4,.75,1.3,4.6,4.9,5.6,5.8,9.2,9.9,10.2):around(y,a,.9*ping(1240,.09,((1,1),(2.3,.6),(4.1,.3)),.3),.5)
    return y
def rain():       # rain on a tin roof
    y=both(lambda:.22*noise(1800,8000)*slow(.1,.4,.3)+.12*noise(300,900))
    for _ in range(900):around(y,rng.uniform(0,T),rng.exponential(.28)*ping(rng.uniform(900,3400),.005,((1,1),(1.6,.6)),.2),rng.uniform(-1,1))
    return y
def alarm():      # every siren in the building, heard through two floors, and the generator that came on
    f=np.where((t%1.5)<.75,392,311);s=np.sin(2*np.pi*np.cumsum(f)/R)+.4*np.sin(4*np.pi*np.cumsum(f)/R);s*=np.abs(np.sin(np.pi*t/.75))**.3*np.clip(np.sin(2*np.pi*(t-1)/T)*1.6,0,1)
    s=np.fft.irfft(np.fft.rfft(s)/(1+(hz/700)**2),N);g=sum(tone(37.5*k)*h for k,h in ((1,.5),(2,.7),(3,.4),(4,.35),(6,.2)))*(.75+.25*np.sin(2*np.pi*12.5*t));return pair(.55*s+.5*g,.55*np.roll(s,300)+.5*g)
def gears():      # a mechanism wound tight
    y=pair(*(2*[.12*tone(311)+.1*tone(466)]))*slow(.1,.3,.6)[:,None]
    for i in range(48):around(y,i*.25,(1 if i%4==0 else .5)*ping(820 if i%4 else 610,.018,((1,1),(2.4,.5)),.5),-.4 if i%2 else .4)
    return y
def groan():      # tons of iron, thinking about it
    y=both(lambda:.25*noise(30,75))
    for a,f,p in ((.5,86,-.7),(3.4,61,.6),(6.2,104,-.2),(8.8,73,.8),(10.6,92,-.8)):
        n=int(3.2*R);q=np.arange(n)/n;c=np.cumsum(f*(1+.22*np.sin(np.pi*q*1.5)))/R;around(y,a,sum(np.sin(2*np.pi*c*k)*g for k,g in ((1,1),(2.31,.6),(3.87,.45),(5.9,.3)))*np.sin(np.pi*q)**1.5,p)
    return y
def tombs():      # stone bottles under the floor, each blown across at its own depth, and drops landing in them
    y=both(lambda:.25*noise(35,90))
    for f,p in ((131,-.8),(98,.7),(165,.1)):
        x=noise(f*.98,f*1.02,0,.03)*slow(.08,.3,1)**1.5+.35*noise(f*1.5,f*6,-3)*slow(.08,.3,1)**2;y+=x[:,None]*np.array([np.sqrt((1-p)/2),np.sqrt((1+p)/2)])
    for a,f,p in ((.7,720,-.6),(2.9,540,.7),(4.1,860,.2),(6.6,610,-.9),(8.3,930,.9),(9.4,540,.7),(11.2,720,-.6)):
        n=int(.5*R);q=np.arange(n)/R;around(y,a,3*np.sin(2*np.pi*np.cumsum(f*(1+.6*np.exp(-q/.02)*0+.25*np.minimum(1,q/.05)))/R)*np.exp(-q/.07)*np.minimum(1,q/.002),p)
    return y
def street():     # awnings slapping overhead, and strings of little shop bells in the same wind
    y=np.zeros((N,2));g=slow(.12,.4,.85)
    for f,pan in ((2.6,-.7),(3.4,.75),(2.1,0)):
        a=rng.uniform(0,.4)
        while a<T:
            around(y,a,g[int(a*R)%N]*1.3*burst(120,1100,.045),pan);a+=rng.normal(1/f,.07)
    for _ in range(46):
        a=rng.uniform(0,T);around(y,a,.8*g[int(a*R)]*ping(rng.choice([2093,2349,2637,3136,3520]),.22,((1,1),(2.76,.4))),rng.uniform(-1,1))
    return y+both(lambda:.10*noise(400,2500))*g[:,None]
def fan():        # a big old extractor in the wall, dragging a little, with a loose shutter that lifts and drops
    w=np.maximum(0,np.sin(2*np.pi*30*t/T))**4;y=both(lambda:.55*noise(90,420,-2)*(.25+w)+.10*noise(700,2200)*np.roll(w,int(.05*R)))
    y=y+pair(*(2*[.22*tone(82.4)*slow(.1,.3,.4)]))
    for a,p in ((.9,-.6),(1.16,-.6),(3.7,-.55),(5.9,-.6),(6.1,-.6),(6.42,-.6),(9.1,-.55),(10.6,-.6)):
        around(y,a,1.5*rng.uniform(.6,1)*(burst(260,1900,.03)+.6*ping(412,.03,((1,1),(2.7,.5)))[:len(burst(260,1900,.03))]),p)
    for i in range(6):around(y,2*i+1.55,.45*ping(1310,.05,((1,1),(1.52,.6)),.1),.5)     # one dry bearing, once every five turns
    return y
MAKE=dict(school=school,rubble=rubble,sluice=sluice,night=night,rail=rail,arcade=arcade,radio=radio,organ=organ,clerks=clerks,turbine=turbine,breath=breath,locks=locks,howl=howl,wires=wires,rain=rain,alarm=alarm,gears=gears,groan=groan,tombs=tombs,street=street,fan=fan)
if __name__=='__main__':
    f=np.maximum(hz,1)**2;A=1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2));A[0]=0;rows=[]
    for i,(k,fn) in enumerate(MAKE.items()):
        if len(sys.argv)>1 and k not in sys.argv[1:]:continue      # name some to make only those
        rng=np.random.default_rng(900+i);y=fn();y=y-y.mean(0);w=np.fft.irfft(np.fft.rfft(y.mean(1))*A,N)
        y=y*10**(-31/20)/np.sqrt((w*w).mean())                      # the same loudness to an ear, whatever it is made of
        p=np.abs(y).max();y=np.where(np.abs(y)>.7,np.sign(y)*(.7+.25*np.tanh((np.abs(y)-.7)/.25)),y)
        q=np.rint(y*32767).astype('<i2');out=O/f'air_{k}.flac'
        subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','2','-i','-','-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8',str(out)],input=q.tobytes(),check=True)
        rows.append({'class':'original composition or procedural nonmusical SFX'}|dict(id=f'air_{k}',made_by='pass10/airs.py',rate=R,channels=2,frames=N,source='Original synthesis from noise and sine waves; no recording used',license='Original work'));print(k,'peak',round(float(p),2),out.stat().st_size)
    (O/'manifest.json').write_text(json.dumps(rows,indent=1)+'\n')
