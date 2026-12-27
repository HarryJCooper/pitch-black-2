"""Original, deterministic non-musical environmental recordings synthesized from noise and physical approximations.
No musical phrases, samples or external recordings. Mono intentional: HRTF positions each emitter independently.
Requires Python 3 + numpy + FFmpeg with libmp3lame. Run in this directory.
"""
from pathlib import Path
import numpy as np
import wave, subprocess, json, tempfile
SR=44100
rng=np.random.default_rng(26122691)
def N(s): return int(round(s*SR))
def t(n): return np.arange(n)/SR
def noise(n,lo,hi,pink=.45):
    f=np.fft.rfftfreq(n,1/SR)
    w=(1-np.exp(-(f/max(lo,.01))**2))*np.exp(-(f/hi)**2)*(1+f/300)**(-pink)
    a=np.fft.irfft(np.fft.rfft(rng.normal(0,1,n))*w,n)
    return a/(a.std()+1e-15)
def swell(n,a=.025,d=.25):
    x=t(n)
    return (1-np.exp(-x/a))*np.exp(-x/d)
def mod(n,h): return noise(n,.04,h,.05)
def reson(n,f,d,slide=0):
    x=t(n)
    return np.sin(2*np.pi*(f*x+slide*d*(1-np.exp(-x/d)))+rng.uniform(0,2*np.pi))*swell(n,.0015,d)
def add(a,b,s,g=1,loop=False):
    i=N(s)
    if loop: np.add.at(a,(i+np.arange(len(b)))%len(a),g*b)
    elif i<len(a): a[i:min(len(a),i+len(b))]+=g*b[:len(a)-i]
def metal(d=.8,heavy=False):
    n=N(d)
    a=.16*noise(n,180 if heavy else 450,4400,.4)*swell(n,.002,.045)
    a+=.17*noise(n,55,500,.4)*swell(n,.003,.12)
    ff=[109,193,327,592,847] if heavy else [381,689,1133,2071,3329]
    for j,f in enumerate(ff):a+=.105*reson(n,f*rng.uniform(.94,1.06),.15/(1+j*.27),rng.uniform(-18,18))
    return a
def water(n,lo=150,hi=4500):
    return noise(n,lo,hi,.35)*np.clip(1+.42*mod(n,10),.08,2)
def drip(n,f):
    return .23*reson(n,f,.035,460)+.13*reson(n,f*.48,.075,-180)+.15*noise(n,500,4900,.25)*swell(n,.002,.085)
def creak(n,fac=1):
    x=t(n)
    a=.19*noise(n,120,1400,.4)*swell(n,.14,.8)
    for f in [143,249,433,808]:
        p=2*np.pi*(f*fac*x+25*np.sin(x*4.3)+16*np.sin(x*7.7))
        a+=.025*np.sin(p)*swell(n,.17,.57)*(1+.3*mod(n,5))
    a+=.07*noise(n,1600,4800,.3)*swell(n,.09,.45)
    return a

manifest={}
def write(id,a,d,desc,gain,target):
    a=np.nan_to_num(a);a-=a.mean()
    if d:
        assert len(a)==N(d)
        a=np.r_[a[-N(.12):],a,a[:N(.16)]]
    else:
        a[:N(.003)]*=np.linspace(0,1,N(.003));a[-N(.035):]*=np.linspace(1,0,N(.035))
    a*=min(10**(target/20)/(np.sqrt(np.mean(a*a))+1e-15),.89/(np.max(np.abs(a))+1e-15))
    p=Path(id+'.mp3')
    with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
        with wave.open(wav.name,'wb') as w:
            w.setparams((1,2,SR,len(a),'NONE','not compressed'))
            w.writeframes((a*32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',wav.name,'-c:a','libmp3lame','-b:a','72k',str(p)],check=True)
    b=np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(p),'-f','f32le','-acodec','pcm_f32le','-ac','1','-ar',str(SR),'-']),dtype='<f4')
    db=lambda x:round(float(20*np.log10(max(1e-15,x))),2)
    manifest[id]={'file':p.name,'bytes':p.stat().st_size,'duration_s':len(b)/SR,'loop_duration_s':d,'loop_start_s':.12 if d else None,'decoded_peak_dbfs':db(np.max(np.abs(b))),'decoded_rms_dbfs':db(np.sqrt(np.mean(b*b))),'clipped_samples':int((np.abs(b)>=1).sum()),'loop_seam_jump_fullscale':float(abs(b[N(.12)+N(d)-1]-b[N(.12)])) if d else None,'suggested_gain':gain,'description':desc}

# Deterministic materially different performances. Preserve exact signal rhythm, cue onset and duration.
# Original reference RMS/length measured from user-supplied game byte clips. No pitch-coded signals changed.
mapping={}
def variant(base,d,fn,desc,target,loop=False,count=2,aliases=()):
    names=[]
    for v in range(count):
        name=f'{base}_var{v+1}'; n=N(d)
        a=fn(n,v)
        write(name,a,d if loop else None,desc,1,target)
        names.append(name)
    for b in (base,*aliases):mapping[b]=names

def valve(n,v):
    a=.10*noise(n,95,1550+220*v)*swell(n,.06,.5)+.07*noise(n,700,4200+1600*v)*swell(n,.16,.40)
    for i,s in enumerate([.08,.34,.69,.89]): add(a,metal(.58+.06*v,True),s,[.35,.55,.75,.28][i]*rng.uniform(.78,1.15))
    return a
def signal(n,v):
    a=.015*noise(n,450,2900,.6)*swell(n,.03,.4)
    for s in [.02,.17,.51,.66]:
        add(a,metal(.19),s,.63);add(a,.2*noise(N(.11),1000+300*v,6500+1100*v,.1)*swell(N(.11),.001,.026),s,.55)
    return a
def hatch(n,v):
    a=.10*noise(n,110,1500+300*v,.5)*swell(n,.17,.6)
    for s,g in [(.08,.35),(.47,.67),(.86,.23),(1.18,.33),(1.85,.73)]:add(a,metal(.7,True),s,g*rng.uniform(.8,1.2))
    add(a,.13*noise(N(.85),320,4300+900*v,.3)*swell(N(.85),.12,.34),1.22)
    return a
def shutter(n,v):
    a=.14*noise(n,120,1700+600*v,.45)*swell(n,.14,1.2)
    for s in [.08,.34,.73,1.11,1.42,1.73,1.98,2.18]:add(a,metal(.58,True),s,.22*rng.uniform(.7,1.2))
    add(a,metal(.56,True),2.27,.87)
    return a
def paper(n,v):
    a=.065*noise(n,100,660,.55)*swell(n,.1,.65)
    for s,d,g in [(.01,.48,.3),(.32,.65,.23),(.84,.38,.31),(1.4,.49,.21),(1.87,.37,.27)]:
        m=N(d);add(a,noise(m,650+150*v,6200+1700*v,.2)*swell(m,.022,.19)*np.clip(1+.45*mod(m,27+8*v),0,2),s,g)
    return a
def platform(n,v):
    a=creak(n,.79+.16*v)+.035*noise(n,80,830,.55)*swell(n,.2,.9)
    for s in [.22,.85,1.54,2.12]:add(a,metal(.40,True),s,.16*rng.uniform(.7,1.2))
    return a
def water_rise(n,v):
    x=t(n);ramp=np.clip(x/4.7,0,1)**1.1
    a=.26*water(n,110+25*v,3800+700*v)*ramp+.24*noise(n,30,250,.45)*ramp**2
    for s in np.linspace(.1,5.0,19):add(a,drip(N(.55),rng.uniform(280,720)),s,.18+.39*s/5)
    return a
def train(n,v):
    x=t(n);passby=np.exp(-((x-3.6)/1.48)**2);vel=np.clip(.4+1.8*passby,.4,2.2);phase=np.cumsum(vel)/SR
    a=.31*noise(n,38,350,.5)*passby+.105*noise(n,400,2500+700*v,.45)*passby**1.4
    a+=.14*noise(n,130,2200,.5)*passby*(.6+.4*np.cos(2*np.pi*4*phase)**12)
    for s in np.arange(.85,6.9,.41):add(a,metal(.24,True),s,.18*np.exp(-((s-3.6)/1.8)**2)*rng.uniform(.75,1.15))
    return a
def foot(n,v,heavy=False):
    # Heel and toe force impulses at close interval, leather/surface scrape and quiet tail.
    a=.18*noise(n,45,430 if heavy else 800,.35)*swell(n,.002,.020 if heavy else .009)
    a+=.15*noise(n,500+180*v,3800+800*v,.25)*swell(n,.001,.020)
    a+=.09*reson(n,111+23*v,.034)
    if heavy:
        add(a,.13*noise(N(.23),70,650,.4)*swell(N(.23),.003,.046),.047+.007*v)
        add(a,.09*noise(N(.28),350,3200,.55)*swell(N(.28),.015,.08),.115)
        add(a,.05*noise(N(.19),90,1700,.4)*swell(N(.19),.016,.06),.27)
    return a
def grit(n,v):
    a=.10*noise(n,950+150*v,7500,.15)*swell(n,.02,.29)
    for s in [.035,.15,.31,.47]:add(a,foot(N(.19),v),s,rng.uniform(.15,.33))
    return a
def bump(n,v):
    a=.29*noise(n,55,690,.5)*swell(n,.004,.066)+.12*noise(n,320,1900,.4)*swell(n,.005,.03)
    a+=.15*reson(n,94+24*v,.085)
    return a
def clunk(n,v):return metal(n/SR,True)
def door(n,v):
    a=.1*creak(n,.95+.22*v)+.11*noise(n,200,3200,.48)*swell(n,.05,.32)
    add(a,metal(.24,True),.025,.65);add(a,metal(.33),.61,.4);return a
def doorc(n,v):
    a=.2*bump(n,v);add(a,metal(.44,True),.06,.83);add(a,metal(.31),.27,.35);return a
def cloth(n,v):
    return .21*noise(n,420+80*v,5300+800*v,.45)*swell(n,.025,.16)*np.clip(1+.47*mod(n,28+8*v),.03,2)
def pump(n,v):
    x=t(n);pulse=(.5+.5*np.cos(2*np.pi*1.2*x+.18*np.sin(2*np.pi*.2*x)))**2
    a=.20*noise(n,38,260+30*v,.65)*(.75+.28*pulse+.1*mod(n,.7))
    a+=.065*water(n,260,2600+500*v)*(.6+.65*pulse)+.022*noise(n,200,7500,.4)*(1+.38*mod(n,5))
    for s in rng.uniform(0,15,31):add(a,drip(N(.30),rng.uniform(300,900)),s,rng.uniform(.07,.25),True)
    return a
def rail(n,v):
    a=.19*noise(n,30,180+20*v,.55)*(1+.18*mod(n,.53))+.06*noise(n,180,1300,.8)*(1+.33*mod(n,.37))
    a+=.014*noise(n,1000,4700,.55)*(1+.4*mod(n,1))
    for s in [2.3,7.1,12.4]:add(a,creak(N(2.4),1.0+.15*v),s,.14,True)
    return a
def flood(n,v):
    a=.12*noise(n,55,470,.65)*(1+.3*mod(n,.6))+.12*water(n,220,3800+600*v)*(1+.28*mod(n,.6))
    for s in rng.uniform(0,16,38):add(a,drip(N(.40),rng.uniform(245,1300)),s,rng.uniform(.14,.31),True)
    return a
variant('ep_valve_clunk',1.6,valve,'Hydraulic valve: alternative texture; same four closure events.',-19.9)
variant('ep_cross_signal',1.3,signal,'Rail relay: exact original two pairs of four clacks (0.02,0.17,0.51,0.66s).',-23.4)
variant('ep_hatch',2.6,hatch,'Locking hatch: same five mechanical changes and scrape.',-22.8)
variant('ep_shutter',2.8,shutter,'Guide rail shutter: same final closure at 2.27s.',-21.3)
variant('ep_archive_paper',2.4,paper,'Dry paper: alternate fibre roughness, same event placement.',-24.8)
variant('ep_platform_creak',3,platform,'Load-bearing flex: subtly varied resonances, same bolts.',-22.4)
variant('ep_water_rise',5.5,water_rise,'Rising water: same 4.7s rise ramp and duration.',-21.4)
variant('ep_train_pass',7.5,train,'Train: same pass centre 3.6s and speed profile.',-22.5)
variant('lw_grit',.82,grit,'Loose stones underfoot, alternating particle contacts.',-24.5)
variant('step0',.13,lambda n,v:foot(n,v),'Light footfalls, heel/toe and subtle texture.',-22.4,count=3,aliases=('step1','step2','step3','step4'))
variant('boot0',.52,lambda n,v:foot(n,v,True),'Heavy boot impacts, weight shift and scrape tail.',-23.1,count=3,aliases=('boot1','boot2','boot3','boot4'))
variant('bump',.57,bump,'Muted impact body and scrape, no tonal cue.',-17.9)
variant('clunk',.21,clunk,'Short blunt metallic mechanism.',-21.7)
variant('door',.94,door,'Door latch then hinge motion.',-22.8)
variant('doorc',.57,doorc,'Door closure and latch.',-19.9)
variant('cloth',.60,cloth,'Near-body fabric friction.',-23.6)
variant('ep_waterpump',15,pump,'Pump loop: exact cycle cadence & guard, new water sputters.',-26.4,loop=True)
variant('ep_rail_amb',16,rail,'Rail tunnel bed: exact duration and guard, new air flow.',-30.5,loop=True)
variant('ep_flood_amb',16,flood,'Flood loop: exact duration and guard, new bubbles.',-28.4,loop=True)

# Appended pack format: zero-based pack index 22 corresponds to scene23.mp3; byte ranges are separate self-contained MP3s.
pack=Path('scene23.mp3')
with pack.open('wb') as f:
    for name,m in manifest.items():
        clip=Path(m['file']).read_bytes();m['index']=[22,f.tell(),len(clip)];f.write(clip)
Path('manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
Path('variants.json').write_text(json.dumps(mapping,indent=2)+'\n')
print(len(manifest),'variants across',len(mapping),'logical names;',pack.stat().st_size,'bytes')
