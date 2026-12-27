"""Original nonmusical procedural ambience and foley. No samples or recordings."""
import numpy as np, wave, subprocess, json
from pathlib import Path
SR=44100
rng=np.random.default_rng(221260)
def time(n):return np.arange(n)/SR
def N(s):return int(SR*s)
def noise(n,lo=120,hi=6000,pink=.5):
    f=np.fft.rfftfreq(n,1/SR)
    weights=(1-np.exp(-(f/max(1,lo))**2))*np.exp(-(f/hi)**2)*(1+f/250)**(-pink)
    a=np.fft.irfft(np.fft.rfft(rng.normal(0,1,n))*weights,n)
    return a/(np.std(a)+1e-12)
def mod(n,rate=.4):
    return noise(n,.025,rate,.05)
def env(n,attack=.008,decay=.18):
    t=time(n);return (1-np.exp(-t/attack))*np.exp(-t/decay)
def res(n,f,decay=.1,slide=0):
    t=time(n);phase=2*np.pi*(f*t+slide*decay*(1-np.exp(-t/decay)))
    return np.sin(phase+rng.uniform(0,6.283))*env(n,.0015,decay)
def add(a,b,start,amp=1,wrap=False):
    i=int(start*SR)
    if wrap:
        idx=(i+np.arange(len(b)))%len(a);np.add.at(a,idx,b*amp)
    else:
        length=min(len(a)-i,len(b))
        if length>0:a[i:i+length]+=b[:length]*amp
def stone(n):
    return .27*noise(n,100,1400)*env(n,.005,.10)+.20*noise(n,1300,8000,.15)*env(n,.002,.028)+.12*res(n,180,.055)
def rustle(n):
    t=time(n); b=noise(n,270,4800,.2)*env(n,.07,.3)
    b*=np.maximum(.05,1+.36*np.sin(t*2*np.pi*8.4)+.32*noise(n,.1,25,.05))
    return b
manifest={}
def write(name,a,loop=None,desc="",gain=.4,target=-24):
    a=np.nan_to_num(a);a-=np.mean(a)
    if loop:
        # Explicit pad: playback window 0.12 .. 0.12+loop matches PB engine.
        a=np.r_[a[-N(.12):],a,a[:N(.16)]]
    else:
        # fade ends and start to keep independent file decode free of ticks
        a[:N(.002)]*=np.linspace(0,1,N(.002))
        a[-N(.025):]*=np.linspace(1,0,N(.025))
    rms=np.sqrt(np.mean(a*a));a*=min(10**(target/20)/max(1e-12,rms),.77/max(1e-12,np.abs(a).max()))
    q=(a*32767).astype('<i2')
    wav=Path(name+'.wav')
    with wave.open(str(wav),'wb') as w:w.setparams((1,2,SR,len(a),'NONE','not compressed'));w.writeframes(q)
    mp3=Path(name+'.mp3')
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','80k',str(mp3)],check=True)
    decoded=np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(mp3),'-f','f32le','-acodec','pcm_f32le','-ac','1','-ar',str(SR),'-']),dtype='<f4')
    peak=float(np.max(np.abs(decoded)));rms=float(np.sqrt(np.mean(decoded**2)));jump=float(abs(decoded[N(.12)+N(loop)-1]-decoded[N(.12)])) if loop else None
    manifest[name]={'file':mp3.name,'wav':wav.name,'duration_s':len(decoded)/SR,'bytes':mp3.stat().st_size,'loop_duration_s':loop,'loop_start_s':.12 if loop else None,'decoded_peak_dbfs':round(20*np.log10(max(peak,1e-12)),2),'decoded_rms_dbfs':round(20*np.log10(max(rms,1e-12)),2),'clipped_samples':int((np.abs(decoded)>=1).sum()),'loop_seam_jump_fullscale':jump,'suggested_gain':gain,'description':desc}
# Busy street ambience, not artificial voice babble: distant group movement, loose wooden stall, canvas, cobbles.
n=N(12)
a=noise(n,85,900,.6)*(.10+.025*mod(n,.9))+noise(n,300,2200,.3)*(.032+.009*mod(n,.55))
for _ in range(23):
    t=rng.uniform(0,12); add(a,rustle(N(rng.uniform(.45,.9))),t,rng.uniform(.012,.05),True)
for _ in range(35):
    t=rng.uniform(0,12); add(a,stone(N(.28)),t,rng.uniform(.025,.10),True)
write('lw_market',a,12,'Diffuse cobbles/canvas/nearby movement; use two separated world sources at different gains.',.25,-28)
n=N(1)
a=.30*rustle(n)+.10*noise(n,100,650)*env(n,.008,.12)
add(a,stone(N(.27)),.25,.22)
write('lw_market_rustle',a,None,'Pass-by clothing and step rustle; random spatial one-shots.',.55,-23)
n=N(2.8);t=time(n);a=.08*noise(n,90,2400,.65)*env(n,.2,.9)
for m,start in enumerate(np.arange(.13,2.5,.26)):
    b=stone(N(.35))+.15*res(N(.35),310+rng.uniform(-25,25),.08)
    add(a,b,start,.23*(1-.26*m/9))
for start in [.25,.97,1.74]:
    b=noise(N(.64),290,2000)*env(N(.64),.11,.17)
    add(a,b,start,.08)
write('lw_cart',a,None,'Irregular rolling handcart/clacking wheels and axle rub; moving street source.',.65,-23)
# Giant church: smooth air bed with slow breathing and infrequent distant timber/stone resonances (not tonal music)
n=N(12);a=noise(n,35,320,.75)*(.24+.04*mod(n,.32))+noise(n,130,1500,.5)*(.045+.012*mod(n,.45))
for start in [1.4,8.5]:
    m=N(2.2);b=.045*noise(m,85,580,.6)*env(m,.16,.6)
    for f,d in [(137,.25),(217,.33),(384,.19)]:b+=.008*res(m,f,d,4)
    add(a,b,start,1,True)
write('lw_church',a,12,'Very low airy cavernous air pressure and old building settling; use wet .65–.9 and huge room IR.',.24,-32)
n=N(2.2);t=time(n)
a=.16*noise(n,90,550)*env(n,.14,.8)+.07*noise(n,400,3600,.4)*env(n,.12,.48)
for f,d,sh,start in [(130,.32,12,0),(240,.35,-22,.34),(510,.24,30,.58)]:
    m=N(1.1);add(a,res(m,f,d,sh),start,.10)
write('lw_creak',a,None,'Localized stone/wood movement; use near a pillar or distant archway.',.45,-24)
# Crypt: rich water hiss, little subterranean gurgles; dark near-space air.
n=N(12);a=.085*noise(n,80,430,.8)*(1+.17*mod(n,.6))+.022*noise(n,400,5000,.24)*(1+.12*mod(n,2.5))
def drip(n,f=1050):
    t=time(n)
    # descending wet droplet resonance and short turbulence splash, inharmonic and nonmusical
    p=2*np.pi*(f*t+420*.035*(1-np.exp(-t/.035)))
    return .2*np.sin(p)*env(n,.0011,.032)+.065*noise(n,900,6500,.15)*env(n,.001,.068)+.09*res(n,f*.57,.06)
for start in rng.uniform(0,12,54):
    add(a,drip(N(.28),rng.uniform(420,1650)),start,rng.uniform(.04,.16),True)
write('lw_crypt',a,12,'Constant trickling wet stone, varied close drips and rumble; spatial layers at different locations.',.30,-28)
n=N(.82);a=drip(n,790);add(a,drip(N(.43),1350),.095,.36)
write('lw_drip',a,None,'Distinct drops into shallow water; occasional foreground point source.',.55,-24)
n=N(.82);a=.10*noise(n,1000,8100,.12)*env(n,.03,.31)+.08*noise(n,90,430,.3)*env(n,.01,.13)
for s in [.04,.17,.31,.47]:add(a,stone(N(.2)),s,.19)
write('lw_grit',a,None,'Grit and tiny loose stones under a shoe; close player source or distant threat cue.',.50,-24)
# Thrown object: readable windup / flight / loud impact / scatter. Keep cue distinct from footsteps and spoken whispers.
n=N(1.35);a=.020*noise(n,1200,6800,.1)*env(n,.004,.09)
b=stone(N(.6))*.6
for f,d in [(515,.12),(812,.072),(1470,.09),(2380,.035),(3450,.028)]:
    b+=res(len(b),f,d,rng.uniform(-10,10))*.18
add(a,b,.24,1.1)
for i,start in enumerate([.37,.48,.66,.83,1.05]):
    m=N(.22);b=stone(m)*.6+res(m,1200+i*130,.045)*.18
    add(a,b,start,.44*.70**i)
write('lw_throw',a,None,'Pronounced stone/ceramic impact, bouncing fragments; guard distraction landing point, not player.',1.0,-18)
# Vault: subdued air moving through metal vents, random material creak distinct from safe ticks.
n=N(10);a=noise(n,40,180,.5)*(.11+.018*mod(n,.6))+noise(n,260,1300,.6)*(.032+.008*mod(n,.9))
for s in [2.4,7.8]:
    m=N(1.8);b=.07*noise(m,140,980,.4)*env(m,.3,.5)+.009*res(m,331,.43,-15)
    add(a,b,s,1,True)
write('lw_vault',a,10,'Deep air vent hiss with subdued metal structure; low gain to protect ticking safe cue.',.18,-32)
Path('manifest.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps(manifest,indent=2))
