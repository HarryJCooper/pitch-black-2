"""Pass 8 sounds: footsteps per surface, the quad bike and the Megapedes.
Original synthesis, layered in places with CC0 recordings from game-sound-effects 0.2.6. Mono, dry: the game places them.
Run with a Python that has numpy and scipy:  python make_sounds.py [name-prefix ...]"""
import numpy as np, json, pathlib, hashlib, subprocess, sys
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly
ROOT=pathlib.Path(__file__).resolve().parent; OUT=ROOT/'sounds'; OUT.mkdir(exist_ok=True)
CAT=pathlib.Path('/tmp/pb2-commercial-audit/package/public/sounds'); R=48000; rows=[]; used=[]
rng=np.random.default_rng(80226)
T=lambda d:np.arange(round(d*R))/R
def filt(x,lo,hi,o=2):
    if lo<=0: s=butter(o,hi,'low',fs=R,output='sos')
    elif hi>=R/2: s=butter(o,lo,'high',fs=R,output='sos')
    else: s=butter(o,[lo,hi],'band',fs=R,output='sos')
    return sosfilt(s,x)
def nz(n,lo,hi,o=2): return filt(rng.standard_normal(n),lo,hi,o)
def cc0(path,trim=True):
    f=CAT/(path+'.mp3'); b=f.read_bytes(); used.append({'path':path+'.mp3','sha256':hashlib.sha256(b).hexdigest(),'license':'CC0-1.0'})
    x=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(f),'-f','f32le','-ac','1','-ar',str(R),'-']),'<f4').astype(float)
    if trim:
        k=np.flatnonzero(abs(x)>.02*abs(x).max()); x=x[max(0,k[0]-24):k[-1]+240]
    return x/(abs(x).max()+1e-9)
def put(a,w,at,g=1.):
    i=int(round(at*R)); 
    if i<0: w=w[-i:]; i=0
    n=min(len(w),len(a)-i)
    if n>0: a[i:i+n]+=g*w[:n]
def wrap(a,w,at,g=1.):          # paste into a loop, the tail carrying on at the start
    i=int(round(at*R))%len(a); idx=(i+np.arange(len(w)))%len(a); np.add.at(a,idx,g*w)
def modal(d,fs,ks,ws):
    x=T(d); v=sum(w*np.sin(2*np.pi*f*x+rng.uniform(0,6.28))*np.exp(-x/k) for f,k,w in zip(fs,ks,ws)); return v*np.minimum(1,x/.0004)
def env(d,a,k): x=T(d); return np.minimum(1,x/a)*np.exp(-np.maximum(0,x-a)/k)
def aw(x):                       # A-weighted level of the loudest 50 ms
    X=np.fft.rfft(x); f=np.maximum(np.fft.rfftfreq(len(x),1/R),1)**2
    A=1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2)); y=np.fft.irfft(X*A,len(x)); w=int(.05*R)
    p=np.convolve(y*y,np.ones(w)/w,'same') if len(y)>w else y*y; return 10*np.log10(p.max()+1e-12)
def save(name,a,note,level=None,peak=.86,cls='original procedural footstep or ride sound',ch=1):
    if ch==1:
        a=filt(a-np.mean(a),32,R/2,1) if not name.endswith('_l') else a
        if level is not None: a=a*10**((level-aw(a))/20)
        m=abs(a).max()
        if m>peak: a=np.tanh(a/peak*1.15)/np.tanh(1.15*m/peak)*peak if m<peak*2.6 else a*peak/m
        n=min(120,len(a)//8)
        if not name.endswith('_l'): a[-n:]*=np.linspace(1,0,n)
    pcm=np.rint(np.clip(a,-1,1)*32767).astype('<i2').tobytes(); f=OUT/(name+'.flac')
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac',str(ch),'-i','-','-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8',str(f)],input=pcm,check=True)
    b=f.read_bytes(); src=list({u['path']:u for u in used}.values())
    rows.append(dict(id=name,klass='original composition or procedural / sourced CC0 replacement',source=src,description=note,rate=R,channels=ch,frames=len(pcm)//2//ch,encoded_sha256=hashlib.sha256(b).hexdigest(),pcm_sha256=hashlib.sha256(pcm).hexdigest(),loudness=round(aw(a if ch==1 else a.mean(1)),1)))
want=lambda *p: len(sys.argv)<2 or any(q.startswith(a) or a.startswith(q) for a in sys.argv[1:] for q in p)

# ---------------------------------------------------------------- footsteps
# A step is a heel (a knock with a click on it), a roll (grit under the sole) and a toe (softer, later).
# The information a listener uses is between 300 Hz and 7 kHz, so that is where the energy goes.
SURF={
 'stone':dict(n=5,body=('rpg-audio/footstep0',[0,1,2,3,6]),b=.55,knock=[(210,.018,.50),(430,.013,.42),(905,.008,.36),(1870,.005,.26),(3300,.003,.18)],click=(.0035,1500,8500,.62),roll=(1300,6500,.20,.055),toe=.50,gap=.105,d=.34),
 'wet':  dict(n=5,body=('rpg-audio/footstep0',[0,1,2,3,6]),b=.45,knock=[(190,.020,.45),(395,.014,.36),(820,.008,.28),(1700,.005,.18)],click=(.004,1200,7000,.42),roll=(1700,8000,.20,.07),toe=.52,gap=.11,d=.46,splash=1),
 'metal':dict(n=5,body=('impact-sounds/impactPlate_light_00',[0,1,2,3,4]),b=.20,knock=[(247,.10,.30),(613,.085,.34),(1187,.060,.30),(1964,.045,.22),(3120,.030,.15),(4630,.018,.09)],click=(.003,1800,9000,.5),roll=(2200,8000,.09,.04),toe=.55,gap=.10,d=.44),
 'wood': dict(n=5,body=('impact-sounds/footstep_wood_00',[0,1,2,3,4]),b=.42,knock=[(148,.034,.50),(312,.026,.52),(587,.017,.38),(1130,.010,.24),(2250,.005,.14)],click=(.004,900,5500,.42),roll=(700,3800,.13,.05),toe=.55,gap=.105,d=.36,creak=1),
 'grit': dict(n=5,body=('impact-sounds/footstep_snow_00',[0,1,2,3,4]),b=.40,knock=[(160,.022,.40),(350,.014,.28)],click=(.006,900,6000,.30),roll=(900,9000,.10,.09),toe=.66,gap=.12,d=.42,grains=46),
 'soft': dict(n=5,body=('impact-sounds/footstep_carpet_00',[0,1,2,3,4]),b=.75,knock=[(170,.022,.42),(330,.014,.25)],click=(.007,500,3000,.20),roll=(500,3200,.16,.06),toe=.55,gap=.11,d=.30),
}
LEVEL={'stone':-21.5,'wet':-21,'metal':-21.5,'wood':-21.5,'grit':-21.5,'soft':-24.5}
def contact(s,v,k):               # one meeting of sole and floor
    d=s['d']; a=np.zeros(round(d*R)); det=rng.uniform(.94,1.06)
    put(a,modal(d,[f*det*rng.uniform(.985,1.015) for f,_,_ in s['knock']],[q*rng.uniform(.9,1.1) for _,q,_ in s['knock']],[w for *_,w in s['knock']]),0,v)
    t,lo,hi,g=s['click']; put(a,nz(round(.03*R),lo,hi)*env(.03,.0003,t),0,g*v*1.5)
    return a
def step(kind,i):
    s=SURF[kind]; a=np.zeros(round(s['d']*R)); body=cc0(s['body'][0]+str(s['body'][1][i%5]))
    body=filt(body,150,R/2,1); body/=abs(body).max(); gap=s['gap']*rng.uniform(.88,1.12)
    put(a,contact(s,1,i),0); put(a,body,.001,s['b']); put(a,contact(s,s['toe']*rng.uniform(.85,1.15),i),gap)
    lo,hi,g,k=s['roll']; n=nz(round((gap+.12)*R),lo,hi); e=np.sin(np.pi*np.minimum(1,np.arange(len(n))/len(n)))**1.4*(1+.6*nz(len(n),20,90)); put(a,n*e,.012,g*1.3)
    if s.get('splash'):
        x=nz(round(.24*R),1400,9500)*env(.24,.012,.05)*(1+.8*nz(round(.24*R),30,140)); put(a,x,.006,.34)
        for _ in range(9):         # drops falling back: short rising chirps
            q=T(.035); f=rng.uniform(900,2600); put(a,np.sin(2*np.pi*(f*q+f*9*q*q))*np.exp(-q/.007),rng.uniform(.04,.32),rng.uniform(.05,.17))
    if s.get('grains'):
        for _ in range(s['grains']):
            at=abs(rng.normal(0,.05))+(gap if rng.random()<.45 else 0); w=nz(round(.012*R),1200,9000)*env(.012,.0002,rng.uniform(.0008,.003)); put(a,w,at,rng.uniform(.15,1.1))
    if s.get('creak') and i in (1,4):
        q=T(.13); f=310+60*np.sin(2*np.pi*3.1*q)+i*24; saw=((np.cumsum(f)/R)%1-.5); put(a,filt(saw,500,2600)*np.sin(np.pi*q/.13)**2,.07,.30)
    return a
SCUFF={'stone':(900,6500),'wet':(1200,8500),'metal':(1500,8000),'wood':(600,4200),'grit':(900,9000),'soft':(400,2800)}
for k,s in SURF.items():
    if want('st_'+k):
        for i in range(s['n']): used=[]; save(f'st_{k}{i}',step(k,i),f'Player footstep on {k}: heel, roll and toe, take {i+1}.',LEVEL[k])
        for i in range(2):         # turning on the spot, or bringing the feet together
            used=[]; lo,hi=SCUFF[k]; d=.19; n=round(d*R); a=nz(n,lo,hi)*np.sin(np.pi*np.arange(n)/n)**1.2*(1+.9*nz(n,18,80)); put(a,contact(s,.55,i),.10+.02*i)
            if s.get('splash'): put(a,nz(round(.1*R),1800,9000)*env(.1,.01,.03),.05,.3)
            save(f'st_{k}_turn{i}',a,f'Sole pivoting on {k}, take {i+1}.',LEVEL[k]-6)
# A patrol walks in nailed boots: heavier, slower, with a steel edge nobody else has.
if want('boot'):
    for i in range(5):
        used=[]; a=np.zeros(round(.46*R)); body=filt(cc0(f'rpg-audio/footstep0{[5,7,8,9,4][i]}'),110,R/2,1); s=SURF['stone']; put(a,body/abs(body).max(),0,.8)
        put(a,contact(s,.9,i),0); put(a,modal(.2,[2310*rng.uniform(.97,1.03),3890,5480],[.022,.014,.008],[.30,.22,.12]),.001,.55); put(a,contact(s,.6,i),.135)
        put(a,modal(.12,[2650,4300],[.012,.008],[.2,.13]),.136,.5); put(a,nz(round(.16*R),900,5200)*np.sin(np.pi*np.arange(round(.16*R))/round(.16*R)),.02,.16)
        save(f'boot{i}',a,f'Patrol boot with steel heel and toe on stone, take {i+1}.',-21.5)
# Touching a wall: a shoulder and a palm, not a sub-bass thud.
if want('bump'):
    used=[]; a=np.zeros(round(.42*R)); put(a,modal(.3,[118,236,410,760],[.05,.034,.02,.01],[.7,.55,.36,.2]),0); put(a,nz(round(.05*R),500,4500)*env(.05,.0006,.009),0,.9); n=round(.26*R); put(a,nz(n,900,5200)*np.sin(np.pi*np.arange(n)/n)**1.5,.05,.20)
    save('bump',a,'Shoulder and hand meeting a wall, then cloth sliding off it.',-23)

# ---------------------------------------------------------------- the quad bike
# One big cylinder: a pulse every second turn, through a short pipe, with valves, gearbox and intake.
# Three speeds loop exactly and are mixed by throttle. The band above 2 kHz is left mostly free for the creatures.
def engine(rpm,cycles,rough,bright):
    fire=rpm/120; n=round(cycles/fire*R); a=np.zeros(n)
    pipe=[(92,.030,1.),(188,.022,.95),(301,.016,.80),(447,.011,.62),(690,.007,.46),(1040,.0045,.30*bright),(1620,.003,.18*bright)]
    jit=rng.normal(0,rough*.035,cycles); amp=1+rng.normal(0,rough*.16,cycles)
    for c in range(cycles):
        at=(c+jit[c])/fire; w=np.zeros(round(.16*R)); x=T(.16)
        for f,k,g in pipe: w+=g*np.sin(2*np.pi*f*x*(1+.06*np.exp(-x/.01)))*np.exp(-x/k)
        w+=.55*nz(len(w),160,1500)*np.exp(-x/.011); wrap(a,w,at,amp[c])
        for j,(ph,g) in enumerate(((.18,.10),(.43,.13),(.71,.09))):        # valves and rocker slap
            wrap(a,modal(.02,[1850+j*230,2700+j*170],[.0022,.0015],[1,.6]),at+ph/fire,g*rng.uniform(.6,1.2))
        wrap(a,nz(round(.35/fire*R),240,820)*np.hanning(round(.35/fire*R)),at+.5/fire,.34*amp[c])  # intake gulp
    t=np.arange(n)/R; h=lambda k:round(k*cycles)  # whole periods, so the loop closes
    for k,g in((11,.045),(22,.026),(17,.02)): a+=g*np.sin(2*np.pi*h(k)*t/(n/R)+.5*np.sin(2*np.pi*2*t/(n/R)))
    return a
def loopsave(name,a,note,level): 
    # repeat, filter in steady state, take one exact turn, and store it with a run-in so the decoder's edges stay outside the loop
    n=len(a); x=np.tile(a,3); x=sosfiltfilt(butter(1,40,'high',fs=R,output='sos'),x)[n:2*n]; x=x*10**((level-aw(x))/20); m=abs(x).max()
    if m>.8: x=np.tanh(x/.8)*.8
    k=round(.12*R); y=np.concatenate([x[-k:],x,x[:round(.2*R)]]); save(name+'_l',y,note); rows[-1]['id']=name; rows[-1]['loop']=n/R; (OUT/(name+'_l.flac')).replace(OUT/(name+'.flac'))
if want('quad'):
    used=[]; loopsave('quad_idle',engine(1650,42,1.0,.7),'Quad bike single-cylinder engine ticking over.',-21)
    used=[]; loopsave('quad',engine(3500,88,.55,1.),'Quad bike engine at a steady ride.',-20)
    used=[]; loopsave('quad_hard',engine(5600,150,.35,1.35),'Quad bike engine pulling hard.',-19)
    # tyres: knobbly tread over grit. Two different takes, one for each side of the player.
    for side in range(2):
        used=[]; n=round(3.0*R); a=np.zeros(n); lumps=66+side*3
        for c in range(lumps): wrap(a,nz(round(.05*R),180,850)*env(.05,.004,.012),(c+rng.normal(0,.13))/lumps*3.0,rng.uniform(.5,1.1))
        for _ in range(420): wrap(a,nz(round(.010*R),700,2600)*env(.01,.0004,rng.uniform(.0008,.0026)),rng.uniform(0,3),.6*rng.uniform(.1,.9)**2)
        w=nz(n*3,200,800); a+=.16*w[n:2*n]*1; loopsave(f'quad_tyre{side}',a,'Knobbly tyre over loose grit, '+('left' if side==0 else 'right')+' side.',-25)
    for i in range(3):
        used=[]; a=np.zeros(round(.75*R)); 
        for at,g in((0,1),(.068,.8)):
            put(a,modal(.4,[74,131,248,466],[.07,.05,.03,.016],[.8,.7,.42,.26]),at,g); put(a,nz(round(.06*R),700,4200)*env(.06,.001,.012),at,.5*g)
        for _ in range(8): put(a,modal(.1,[rng.uniform(900,1500),rng.uniform(2100,3600)],[.018,.009],[.5,.3]),.03+rng.exponential(.10),rng.uniform(.08,.35))
        save(f'quad_bump{i}',a,'Quad bike front then rear wheels hitting a rut, chassis rattling.',-20)
    for i in range(2):
        used=[]; d=.62; n=round(d*R); x=np.arange(n)/n; a=nz(n,450,3600)*np.sin(np.pi*np.minimum(1,x*1.4))**1.2*(1+.8*nz(n,25,110)); sk=cc0(f'freesound/tire_skid-{i+1}'); sk=filt(sk,500,5000)[:n]; a[:len(sk)]+=.35*sk*np.sin(np.pi*np.arange(len(sk))/len(sk))
        for _ in range(60): put(a,nz(round(.01*R),1500,7000)*env(.01,.0002,.0015),rng.uniform(.03,.55),rng.uniform(.2,1.2))
        save(f'quad_slide{i}',a,'Tyres biting sideways and throwing grit as the bike leans.',-20)
    used=[]; d=1.7; a=np.zeros(round(d*R)); f0=11
    for c in range(9): put(a,nz(round(.06*R),250,1900)*np.hanning(round(.06*R)),c/f0,.55); put(a,modal(.05,[410,980,1760],[.012,.007,.004],[.5,.4,.3]),c/f0,.5)
    e=engine(2100,22,.8,1.); put(a,e[:round(.86*R)]*np.minimum(1,np.arange(round(.86*R))/(.05*R)),.84,.16)
    save('quad_start',a,'Starter motor turning over, then the engine catching.',-20)
    # roadside things going by: the ear reads speed from these
    for i in range(4):
        used=[]; d=.55; n=round(d*R); x=np.arange(n)/n; c=.42; g=np.exp(-((x-c)/(.10+.02*i))**2); a=nz(n,220+60*i,1500+350*i)*g+.45*nz(n,1500,5200)*np.exp(-((x-c)/.055)**2)
        save(f'ride_post{i}',a,'Air folding round a roadside post as the bike goes by.',-21)

# ---------------------------------------------------------------- the Megapedes
# Dozens of hard legs in a travelling wave, a wet rasping breath and clicking jaws, nearly all of it above 1 kHz
# where the head shades one ear from the other, and where the engine is not.
def legs(d,rate,waves,g=1.,loop=True):
    a=np.zeros(round(d*R)); n=round(d*rate); par=np.linspace(0,2*np.pi*waves,n)
    for c in range(n):
        at=(c+rng.normal(0,.16))/rate; f=rng.uniform(1500,3400); v=(.32+.68*(.5+.5*np.sin(par[c]))**1.6)*rng.uniform(.65,1.15)
        w=modal(.03,[f*.46,f,f*1.63,f*2.31],[.0045,.0032,.002,.0012],[.34,1,.55,.3]); w+=.5*nz(len(w),2200,9000)*env(.03,.0002,.002)
        (wrap if loop else put)(a,w,at,g*v)
    return a
def breath(d,waves,loop=True):
    n=round(d*R); t=np.arange(n)/R; v=nz(n*3,850,2900)[n:2*n]; am=(.5+.5*np.sin(2*np.pi*round(27*d)*t/d))**2; sw=(.45+.55*np.sin(np.pi*waves*t/d)**2)
    return v*(.25+.75*am)*sw
if want('mega'):
    used=[]; a=legs(3.0,46,9)+.33*breath(3.0,3)+.10*nz(9*R,260,700)[3*R:6*R]
    for at in (.55,1.42,1.60,2.51): wrap(a,modal(.09,[1240,2260,3710],[.016,.010,.006],[.8,.7,.4]),at,.9)
    loopsave('mega',a,'Megapede running alongside: hard legs in a travelling wave, rasping breath, clicking jaws.',-15.5)
    for i in range(3):              # the call: it has seen you, and this is the side it is on
        used=[]; d=.62; n=round(d*R); x=np.arange(n)/n; f=(1500+i*160)*(1+.75*np.sin(np.pi*x**.7))*(1+.03*nz(n,20,60)); ph=2*np.pi*np.cumsum(f)/R
        a=(np.sin(ph)+.6*np.sin(2.02*ph)+.35*np.sin(3.05*ph))*(.4+.6*np.sign(np.sin(2*np.pi*np.cumsum(74+30*x)/R)))*.6; a+=.8*nz(n,1700,6500)*(.4+.6*np.abs(np.sin(2*np.pi*37*x*d))); a*=np.minimum(1,x/.03)*(1-x)**.8
        z=filt(cc0(f'opengameart/zombie-{i+1}'),500,6000)[:n]; a[:len(z)]+=.4*z; put(a,legs(.5,50,2,1,False),.08,.5)
        save(f'mega_call{i}',a,'Megapede rasping call as it breaks out on one side.',-14.5)
    for i in range(2):              # the lunge that misses
        used=[]; d=1.15; n=round(d*R); x=np.arange(n)/R; a=nz(n,350,2600)*np.exp(-((x-.30)/.10)**2)*1.1; put(a,modal(.12,[980,1730,2890,4500],[.026,.018,.010,.006],[1,.9,.6,.35]),.24,1.4); put(a,modal(.08,[1150,2100,3300],[.016,.010,.006],[1,.8,.5]),.285,1.0)
        q=legs(.8,58,3,1,False); put(a,q*np.linspace(1,.1,len(q)),.34,.55)
        for _ in range(40): put(a,nz(round(.012*R),900,6000)*env(.012,.0002,.002),.40+rng.exponential(.18),rng.uniform(.1,.7))
        save(f'mega_miss{i}',a,'Jaws snapping shut on air beside the ear, then the creature tumbling away through grit.',-14)
    for i in range(2):              # the one that lands
        used=[]; a=np.zeros(round(1.25*R)); put(a,modal(.5,[82,163,311,590],[.10,.07,.04,.02],[1,.9,.6,.35]),.02,1.0); m=filt(cc0(f'impact-sounds/impactPlate_heavy_00{i}'),200,R/2,1); put(a,m,.02,.9)
        put(a,modal(.12,[980,1730,2890],[.03,.02,.012],[1,.8,.5]),.0,.8); q=nz(round(.5*R),900,6200)*env(.5,.02,.14)*(1+.8*nz(round(.5*R),30,100)); put(a,q,.10,.55); q=legs(.9,40,2,1,False); put(a,q*np.linspace(1,.15,len(q)),.2,.5)
        save(f'mega_hit{i}',a,'Megapede striking the bike: shell on steel, scrabbling legs.',-12.5)
json.dump(rows,open(OUT/('manifest.json' if len(sys.argv)<2 else 'manifest-partial.json'),'w'),indent=1)
for r in rows: print(r['id'],round(r['frames']/R,2),r['loudness'],r.get('loop',''))
