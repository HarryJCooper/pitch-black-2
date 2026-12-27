"""Original synthetic Foley. No external audio, music, samples, or voices.
Deterministic procedural sound signatures shaped around acoustic materials.
Mono dry sources are positioned and reverberated by the game's HRTF engine.
"""
import numpy as np, json, pathlib, hashlib, subprocess
from scipy.signal import butter,sosfilt
P=pathlib.Path('/tmp/pb2-night-foley');P.mkdir(exist_ok=True);R=48000;rng=np.random.default_rng(271226)
def t(d):return np.arange(round(d*R))/R
def band(n,lo,hi):
 return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=R,output='sos'),rng.standard_normal(n))
def swell(d,a=.01,r=.1):
 x=t(d);return np.minimum(1,x/max(.001,a))*np.minimum(1,np.maximum(0,d-x)/max(.001,r))
def modes(d,frequencies,decays,weights):
 x=t(d);v=np.zeros(len(x))
 for f,k,w in zip(frequencies,decays,weights):v+=w*np.sin(2*np.pi*f*x+rng.uniform(0,.1))*np.exp(-x/k)
 return v*np.minimum(1,x/.001)
def paste(dst,w,when,g=1):
 i=round(when*R);n=min(len(w),len(dst)-i)
 if n>0:dst[i:i+n]+=w[:n]*g
def strike(d,fs,ks,ws,noise=.2):
 x=t(d); return modes(d,fs,ks,ws)+noise*band(len(x),750,11000)*np.exp(-x/.016)*np.minimum(1,x/.0008)
def norm(a,db=-19):
 a=a-np.mean(a);r=np.sqrt(np.mean(a*a));gain=min(.82/max(abs(a)),10**(db/20)/max(r,1e-8));return np.clip(a*gain,-.9,.9)
def render(name,a,note,db=-19):
 a=norm(a,db);b=np.rint(a*32767).astype('<i2').tobytes();f=P/(name+'.flac')
 subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i','pipe:0','-map_metadata','-1','-c:a','flac','-compression_level','8',str(f)],input=b,check=True)
 data=f.read_bytes();rows.append(dict(id=name,klass='original procedural overnight Foley',source='overnight/sfx.py; synthesized from deterministic noise and damped resonances; no external sample',description=note,rate=R,channels=1,frames=len(a),encoded_sha256=hashlib.sha256(data).hexdigest(),pcm_sha256=hashlib.sha256(b).hexdigest(),peak=float(max(abs(a))),rms=float(np.sqrt(np.mean(a*a)))))
rows=[]
# A compact large beam sequence: close tick, bent steel resonance, sub-impact, scattering grit.
d=2.6;x=t(d);a=np.zeros(len(x))
paste(a,strike(.6,[167,493,973,1871,3217],[.23,.16,.11,.046,.03],[.67,.40,.21,.13,.09],.28),.05,.55)
for at,g,sep in [(0.29,.95,1),(0.41,.52,.91),(.65,.72,.83),(1.02,.28,1.2)]:
 paste(a,strike(1.1,[47*sep,119*sep,271*sep,608*sep,1433*sep],[.37,.25,.16,.10,.05],[.9,.45,.30,.17,.08],.45),at,g)
a+=.14*band(len(x),32,240)*np.exp(-np.maximum(0,x-.35)/.55)*np.minimum(1,np.maximum(0,x-.35)/.03)
for at in [.73,.82,.95,1.07,1.22,1.53,1.78,1.95]:paste(a,strike(.1,[467,1900,3401],[.025,.014,.008],[.6,.18,.1],.4),at,rng.uniform(.06,.19))
render('ns_memory_metal',a,'Bent beam collapse in the remembered pumping station; brief resonant metal and scattering grit.',-20)
# Nonmusical physical knock used only by opt-in safe exploration.
for i in range(3):
 a=strike(.24,[318+i*23,680-i*14,1491+i*49,2533],[.045,.035,.018,.009],[.76,.31,.10,.07],.24)
 render('ns_survey_knock'+str(i),a,'Dry double-knock family: short wood/metal tap, separate from combat and puzzle cues.',-19)
# Mechanical relay chatter, no regular melody; imperfect switches and spring return.
d=1.8;x=t(d);a=np.zeros(len(x))
for at,g in [(0.07,.45),(.13,.25),(.29,.66),(.51,.3),(.58,.82),(1.11,.42),(1.24,.55)]:
 paste(a,strike(.16,[221,835,2405,3960],[.055,.018,.012,.006],[.56,.42,.21,.08],.42),at,g)
a+=.05*band(len(x),260,490)*swell(d,.03,.19)*(1+.4*np.sin(2*np.pi*26*x))
render('ns_relay_chatter',a,'Corroded relay contact chatter, short irregular bursts; useful environmental identity.',-20)
# Slow tensioned fibre: intermittent groan, frays and tension snaps.
d=2.4;x=t(d);a=np.zeros(len(x));env=swell(d,.18,.34)
a+=.22*band(len(x),100,1200)*env*(.35+.65*np.sin(np.pi*(1.3*x+.25*x*x))**4)
for at in [.22,.63,1.14,1.59,1.88]:
 paste(a,strike(.24,[111,257,615,1109],[.12,.06,.03,.015],[.49,.3,.13,.06],.30),at,rng.uniform(.20,.6))
render('ns_rope_tension',a,'Fibrous, slow strained rope, tactile narrow creaks without musical pitch.',-22)
# Fine dripping water striking thin steel; imperfect spacing and material.
d=2.8;x=t(d);a=np.zeros(len(x))
for at in [.14,.55,.88,1.37,1.59,2.16,2.47]:
 a0=strike(.27,[733,1198,2772,4430],[.08,.055,.026,.014],[.31,.4,.18,.07],.14)
 q=t(.08);a0[:len(q)]+=.25*np.sin(2*np.pi*(450*q+2400*q*q))*np.exp(-q/.014)
 paste(a,a0,at,rng.uniform(.30,.9))
render('ns_pipe_drip',a,'Irregular water striking a steel pipe, bright near detail in damp space.',-23)
# Machinery under load. Slow random speed irregularity, broadband cavitation.
d=5.2;x=t(d);env=swell(d,.25,.26);f=44+2*np.sin(2*np.pi*.21*x)+.8*np.sin(2*np.pi*.66*x)
phase=np.cumsum(f)/R*2*np.pi;w=.22*np.sin(phase)+.10*np.sin(phase*2.02)+.07*np.sin(phase*3.07)
noise=band(len(x),180,1100);air=band(len(x),800,3100)
a=env*(w+noise*.25*(.25+.75*np.sin(phase/2.1)**6)+air*.07)
render('ns_pump_cavitation',a,'Wide industrial liquid pump pressure, unstable rotor and bubbles; dry mono for distant stage.',-24)
# Air tears through a narrow slot, slow gust and two coarse friction events.
d=4.5;x=t(d);air=band(len(x),80,900);hiss=band(len(x),1100,6500)
env=swell(d,.42,.55)*(.23+.77*np.sin(np.pi*x/d)**2)
a=env*(.36*air+.13*hiss*(.5+.5*np.sin(2*np.pi*.73*x)**2))
render('ns_wind_shear',a,'Air accelerating through narrow aperture, fluttering residual high frequencies.',-25)

# Third-pass mechanical discoveries: each sound belongs to a specific object,
# deliberately distinct from generic warning/step/jingle families.
d=.84;x=t(d);a=np.zeros(len(x))
for at,g,ratio in [(0.025,.54,1),(.12,.77,1.05),(.23,.48,.94),(.35,.8,1.08),(.49,.7,.92),(.59,.48,.98)]:
 paste(a,strike(.22,[123*ratio,423*ratio,1161*ratio,2913*ratio],[.11,.043,.026,.012],[.67,.3,.18,.06],.28),at,g)
a+=.10*band(len(x),150,2400)*swell(d,.04,.16)
paste(a,strike(.2,[90,290,981],[.09,.05,.018],[.76,.30,.16],.4),.65,.72)
render('ns3_wheel_ratchet',a,'Corroded toothed wheel turning and seating a real mechanism, short clustered contact resonances.',-20)

d=2.65;x=t(d);a=np.zeros(len(x));env=swell(d,.27,.8)
# bubbles of changing size over a broadband rushing water body
body=band(len(x),90,1800);spray=band(len(x),1800,6500)
a+=env*(.44*body*(.5+.5*np.sin(2*np.pi*.77*x)**2)+.13*spray)
for at in rng.uniform(.12,2.2,27):
 dur=rng.uniform(.035,.12);q=t(dur);p=rng.uniform(170,950)
 burst=np.sin(2*np.pi*(p*q+500*q*q))*np.exp(-q/rng.uniform(.013,.03))*swell(dur,.002,.025)
 paste(a,burst,float(at),rng.uniform(.04,.16))
render('ns3_sluice_release',a,'Actual opening of a sluice: low water surge, fine spray and scattered bubbles tail away.',-23)

d=1.55;x=t(d);a=.23*band(len(x),160,2200)*swell(d,.12,.23)*(.55+.45*np.sin(np.pi*x*3)**4)
for at,g in [(0.06,.55),(.41,.28),(.94,.35),(1.22,.70)]:
 paste(a,strike(.34,[96,211,570,1570],[.15,.065,.035,.018],[.65,.24,.16,.08],.32),at,g)
render('ns3_shutter_slide',a,'Heavy wood and steel service shutter dragged along a worn track, two end contacts.',-20)

d=.57;x=t(d);a=np.zeros(len(x))
for at,g,r in [(0.035,.8,1),(.14,.46,.93),(.22,.62,1.15),(.37,.35,.85)]:
 paste(a,strike(.19,[1424*r,2739*r,4187*r,6199*r],[.07,.044,.018,.011],[.65,.26,.11,.05],.13),at,g)
render('ns3_brass_key',a,'Small loose brass service key turns against a ring; bright light intimate foley.',-21)

d=.39;x=t(d);a=strike(d,[87,238,632,1731],[.16,.092,.027,.011],[.80,.43,.17,.06],.42)
paste(a,strike(.1,[321,1141,2017],[.028,.017,.01],[.36,.28,.11],.35),.18,.4)
render('ns3_correction_stamp',a,'Heavy mechanical correction plate stamps into the register, dry two-stage tactile contact.',-19)

d=.54;x=t(d);a=np.zeros(len(x))
for at,dur,g in [(0.018,.11,.8),(.17,.16,.48),(.35,.16,.36)]:
 q=t(dur);snap=band(len(q),280,8500)*swell(dur,.003,.08)
 snap+=.18*band(len(q),100,620)*swell(dur,.004,.1)
 paste(a,snap,at,g)
render('ns3_flag_snap',a,'Small linen wind flag snaps and flutters as gust approaches, bright directional transient, not a tone.',-19)

d=.76;x=t(d);a=.16*band(len(x),70,1600)*swell(d,.11,.16)
for at,g in [(.05,.28),(.21,.18),(.39,.40),(.56,.30)]:
 paste(a,strike(.2,[110,310,790],[.12,.065,.024],[.46,.16,.06],.17),at,g)
render('ns3_brace_grip',a,'Leather glove and taut fibre grip, brief human-scaled physical contact.',-24)
d=.55;x=t(d);a=np.zeros(len(x))
paste(a,strike(.50,[213,596,1390],[.10,.04,.025],[.65,.25,.12],.25),.012)
paste(a,strike(.22,[105,352,980],[.08,.047,.021],[.7,.24,.08],.2),.28,.55)
render('ns3_screen_latch',a,'Carved wooden screen latch, short dry mechanical release and stop.',-21)
# Seamless nonmusical rolling steel hazard. Periodic blend at file seam,
# continuous wheel rumble plus irregular broad clacks, not a pitch code.
d=2.6;x=t(d)
def cyclicband(lo,hi):
 q=rng.standard_normal(len(x));return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=R,output='sos'),np.tile(q,3))[len(q):2*len(q)]
a=.48*cyclicband(75,620)+.18*cyclicband(650,3600)
for at,g in [(.16,.24),(.51,.28),(.86,.18),(1.16,.30),(1.52,.23),(1.86,.26),(2.18,.20),(2.44,.29)]:
 paste(a,strike(.15,[155,420,981,2115],[.09,.05,.028,.014],[.48,.26,.15,.09],.37),at,g)
render('ns4_train_roll',a,'Sustained close steel rail wheel/track rolling rumble with irregular bogie clacks. Original procedural nonmusical safety cue.',-22)
# Distinct continuous gas escaping a narrow valve, rather than the
# story's recurring human whistle motif with potentially misleading rests.
d=2.6;x=t(d);a=.28*cyclicband(1200,7800)+.44*cyclicband(2600,4600)
# Continuous turbulent narrow-band breath, no melodic phrase. Exact cyclic
# modulation means the loop does not falsely tell the player pressure fell.
a*=.82+.18*np.sin(2*np.pi*3*x/d)
render('ns4_pressure_high',a,'Continuous high-pressure steam escaping a narrow valve, turbulent narrow-band whistle with no rests.',-23)
d=2.6;x=t(d);a=.13*cyclicband(340,3300)+.24*cyclicband(900,6200)
for at,g in [(.06,.23),(.27,.20),(.52,.27),(.79,.16),(1.07,.26),(1.33,.22),(1.62,.25),(1.95,.18),(2.15,.24),(2.42,.21)]:
 paste(a,strike(.12,[229,580,1468,3150],[.058,.04,.027,.016],[.55,.30,.18,.10],.4),at,g)
render('ns4_chain_tension',a,'Sustained linked-chain counterweight tension, irregular metallic rattles against constant dry friction. Never silent while active.',-23)
# Stationary turbulent water pressure, no recorded crescendo or silent splice.
d=3.1;x=t(d);a=.42*cyclicband(90,680)+.35*cyclicband(500,3000)+.12*cyclicband(2800,6500)
a*=.91+.09*np.sin(2*np.pi*4*x/d)
render('ns5_water_steady',a,'Stable broad-band water forced through a pipe, subtle turbulent fluctuations without a silent restart. Pressure changes are applied by actual game state.',-24)
# A receiver that stays present when tuned. Filtered radio-band air and a
# very soft electrical texture; no melodic tone, no spliced silence.
d=3.0;x=t(d);a=.32*cyclicband(310,1750)+.18*cyclicband(1450,3050)
a*=.93+.07*np.sin(2*np.pi*3*x/d)
render('ns6_radio_carrier',a,'Steady live receiver carrier; soft narrow-band circuitry texture, no musical pitch, no disappearing correct channel.',-26)
# The actual hatch is shut until the player reaches it. A little continuous
# draft against its loose metal fittings, not a repeated door-opening event.
d=3.4;x=t(d);a=.12*cyclicband(150,850)+.19*cyclicband(600,2850)
for at,g in [(.10,.14),(.72,.23),(1.46,.16),(2.14,.24),(2.82,.17)]:
 paste(a,strike(.17,[210,560,1334,2750],[.09,.045,.022,.014],[.55,.28,.17,.10],.25),at,g)
render('ns6_hatch_locator',a,'Loose closed hatch fitting moving in the pressure-driven draft: small irregular dry chain/metal contacts atop a stable mechanical texture.',-26)
(P/'manifest.json').write_text(json.dumps(rows,indent=2))
print(len(rows),'original sound assets generated')
