"""Original dry mono foot-contact synthesis. No external input, melodies,
music, speech or samples. Deterministic independent material/take seeds."""
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
import subprocess,hashlib,json
from audit import metrics
P=Path(__file__).resolve().parent;R=48000;rows=[];stats={}
def create(material,i):
 seed=28122600+['grit','wet','metal'].index(material)*10+i
 rng=np.random.default_rng(seed)
 dur={'grit':.185,'wet':.215,'metal':.175}[material]
 t=np.arange(round(dur*R))/R;n=len(t);a=np.zeros(n)
 def noise(lo,hi):
  q=sosfilt(butter(2,[lo,hi],btype='bandpass',fs=R,output='sos'),rng.normal(size=n))
  return q/max(np.std(q),1e-8)
 def envelope(at,decay,attack=.001):
  x=np.maximum(t-at,0);return (t>=at)*np.minimum(x/attack,1)*np.exp(-x/decay)
 # Sole/contact, not a percussion beat. Low-mid body remains on small
 # headphones; avoid DC and long sub-only components.
 contact=.58*noise(95,420)*envelope(.002+rng.uniform(0,.003),.019,.0018)
 contact+=.15*noise(300,1100)*envelope(.018,.022,.003)
 a+=contact
 if material=='grit':
  # Gravel pieces roll under sole, independent microcontacts and crunch.
  a+=.24*noise(680,2900)*envelope(.013,.043,.004)
  for at in sorted(rng.uniform(.018,.112,8)):
   a+=rng.uniform(.045,.12)*noise(1700,5100)*envelope(at,rng.uniform(.003,.009),.00065)
  a+=.14*noise(500,1600)*envelope(.075,.026,.0035)
 elif material=='wet':
  # Damp stone: brief splash at heel, soft suction and tiny settling drops.
  a+=.22*noise(590,2450)*envelope(.014,.024,.004)
  a+=.24*noise(200,820)*envelope(.071,.034,.006)
  for at in sorted(rng.uniform(.028,.135,5)):
   x=np.maximum(t-at,0);f=rng.uniform(480,930)
   a+=rng.uniform(.035,.065)*np.sin(2*np.pi*(f*x+1600*x*x))*envelope(at,.012,.002)
   a+=rng.uniform(.045,.10)*noise(900,3800)*envelope(at,.006,.0011)
 elif material=='metal':
  # Worn metal floor plate: heel thud into short inharmonic damped panel
  # rattle, no bright prolonged clang that could resemble a puzzle cue.
  at=.006+rng.uniform(0,.003);x=np.maximum(t-at,0)
  for f,d,w in zip([220,441,827,1379],[.033,.023,.018,.009],[.32,.24,.14,.09]):
   a+=w*np.sin(2*np.pi*(f*rng.uniform(.94,1.06))*x)*envelope(at,d,.0014)
  a+=.19*noise(700,3300)*envelope(at,.014,.0017)
  a+=.13*noise(300,1700)*envelope(.055+rng.uniform(-.01,.01),.016,.0028)
 # Small fade guard, DC removal, same full-band RMS range as current steps.
 a-=np.mean(a);a*=np.minimum(t/.001,1)*np.minimum((dur-t)/.015,1);a-=np.mean(a)
 g=min(10**(-23/20)/np.sqrt(np.mean(a*a)),.72/max(abs(a)));a*=g
 return a,seed
descriptions={'grit':'Foot heel on dry dusty stone; close grit crunch and short sole drag.',
 'wet':'Shoe pressing onto damp stone; short soft splash, suction and tiny droplets, no separate alert.',
 'metal':'Heel transfer onto worn metal floor plate; damped midrange panel tick, short contact, no sustained clang.'}
for material in ['grit','wet','metal']:
 for i in range(3):
  id='ns8_step_'+material+('' if i==0 else '_var'+str(i));a,seed=create(material,i)
  pcm=np.rint(a*32767).astype('<i2').tobytes();path=P/(id+'.flac')
  subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i','pipe:0','-map_metadata','-1','-c:a','flac','-compression_level','8',str(path)],input=pcm,check=True)
  encoded=path.read_bytes();dec=subprocess.run(['ffmpeg','-v','error','-i','pipe:0','-f','s16le','pipe:1'],input=encoded,stdout=subprocess.PIPE,check=True).stdout
  assert dec==pcm
  stats[id]=metrics(np.frombuffer(dec,dtype='<i2').astype(float)/32767)
  rows.append(dict(id=id,klass='original procedural overnight Foley',source=f'material-foley.py; independent deterministic noise, damped material modes, seed {seed}; no source samples, no external assets',description=descriptions[material],rate=R,channels=1,frames=len(a),encoded_sha256=hashlib.sha256(encoded).hexdigest(),pcm_sha256=hashlib.sha256(pcm).hexdigest(),peak=float(max(abs(a))),rms=float(np.sqrt(np.mean(a*a))),encodedBytes=len(encoded)))
(P/'manifest.json').write_text(json.dumps(rows,indent=2)+'\n');(P/'metrics.json').write_text(json.dumps(stats,indent=2,default=float)+'\n')
(P/'variations.json').write_text(json.dumps({f'ns8_step_{m}':[f'ns8_step_{m}_var1',f'ns8_step_{m}_var2'] for m in ['grit','wet','metal']},indent=2)+'\n')
print('9 clips; encoded bytes',sum(r['encodedBytes'] for r in rows));print(json.dumps(stats,indent=1,default=float))
