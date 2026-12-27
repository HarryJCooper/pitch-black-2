"""Commercial-clearance rebuild. Every unresolved inherited nonvoice clip is replaced, not reused.
Original matching source packs remain untouched. Native FLAC packs avoid shipping any MP3 decoder.
Requires ffmpeg, numpy, scipy. Music and pitched cues newly composed procedurally.
"""
from pathlib import Path
import numpy as np, json, hashlib, sys, subprocess, re, concurrent.futures, tempfile, math
from scipy.signal import butter,sosfilt
SRC=Path.home()/'Code/pitch-black-episode-2-spatial-lab'; OUT=Path(__file__).resolve().parent.parent; AUDIT=Path('/tmp/pb2-commercial-audit'); CAT=AUDIT/'package/public/sounds'; sr=48000
rng=np.random.default_rng(82126); original=(SRC/'data.js').read_text(); origidx=json.loads(re.search(r'PB.index\s*=\s*(\{.*?\});',original,re.S).group(1));
for n,v in re.findall(r'PB.index\["([^"]+)"\]\s*=\s*(\[[^\]]+\])',original):origidx[n]=json.loads(v)
# Includes generated pace assets appended with Object.assign.
for m in re.finditer(r'Object.assign\(PB.index,\s*(\{.*?\})\);',original,re.S): origidx.update(json.loads(m.group(1)))
loops=json.loads(re.search(r'PB.loops\s*=\s*(\{.*?\});',original).group(1));
for n,v in re.findall(r'PB.loops\["([^"]+)"\]\s*=\s*([\d.]+)',original):loops[n]=float(v)
match=json.load(open(OUT/'rights/matches.json')); unresolved=[n for n,v in match.items() if not v or v[0][0]<.92]; known={n:v[0] for n,v in match.items() if n not in unresolved}
print('Indexed',len(origidx),'known inherited',len(known),'replace',len(unresolved),flush=True)
# Fully traced CC0 source materials (paths relative to game-sound-effects 0.2.6).
SFX={}
def paths(group,*names): return [group+'/'+n+'.mp3' for n in names]
def setsrc(n,*names):SFX[n]=list(names)
for i in range(3):setsrc('punch'+str(i),f'impact-sounds/impactPunch_heavy_00{i}.mp3')
for i in range(5):setsrc('boot'+str(i),f'impact-sounds/footstep_concrete_00{i}.mp3',f'rpg-audio/footstep0{i}.mp3')
for i in range(3):setsrc('slap'+str(i),f'opengameart/splash-{i+1}.mp3',f'impact-sounds/footstep_concrete_00{i}.mp3')
for i in range(2):setsrc('drip'+str(i),f'freesound/drip-{i+1}.mp3')
setsrc('market',*paths('opengameart','crowd-1','wind-2','water_flow-2'));setsrc('bar',*paths('opengameart','crowd-1','laugh-2'));setsrc('wind',*paths('opengameart','wind-1','wind-3','wind-4'));setsrc('fire',*paths('opengameart','campfire-1','campfire-2','campfire-3'))
setsrc('crash',*paths('opengameart','ground_slam-1','car_crash-1'));setsrc('trip',*paths('opengameart','ground_slam-2','splash-4'));setsrc('fall',*paths('opengameart','ground_slam-3','whoosh-1'));setsrc('crack',*paths('opengameart','ground_slam-4'), 'sci-fi-sounds/impactMetal_001.mp3');setsrc('grind','rpg-audio/creak1.mp3','sci-fi-sounds/impactMetal_002.mp3');setsrc('burst',*paths('opengameart','whoosh-2'),'sci-fi-sounds/explosionCrunch_001.mp3');setsrc('queen','sci-fi-sounds/spaceEngineLarge_004.mp3',*paths('opengameart','whoosh-3'));setsrc('pass',*paths('opengameart','whoosh-5'));setsrc('whiff',*paths('opengameart','whoosh-1'));setsrc('swoop',*paths('opengameart','whoosh-3'));setsrc('woosh',*paths('opengameart','whoosh-2','whoosh-5'));setsrc('grab',*paths('opengameart','chain-1','chain-3'));setsrc('rattle',*paths('opengameart','chain-2'),'sci-fi-sounds/impactMetal_002.mp3');setsrc('zap',*paths('opengameart','electric-1'));setsrc('vaultopen','rpg-audio/doorOpen_1.mp3','rpg-audio/metalLatch.mp3',*paths('opengameart','chain-1'));setsrc('tapeon','rpg-audio/metalClick.mp3','rpg-audio/metalLatch.mp3');setsrc('boom','sci-fi-sounds/lowFrequency_explosion_001.mp3',*paths('opengameart','ground_slam-5'));setsrc('win','digital-audio/powerUp2.mp3');setsrc('ping','digital-audio/zap1.mp3');setsrc('slow','digital-audio/phaserDown1.mp3');setsrc('unslow','digital-audio/phaserUp2.mp3')
for n,ps in SFX.items():
 for p in ps:assert (CAT/p).exists(),(n,p)

def decode(b,rate=None,channels=None):
 args=['ffmpeg','-v','error','-i','pipe:0'];
 if rate:args+=['-ar',str(rate)]
 if channels:args+=['-ac',str(channels)]
 r=subprocess.check_output(args+['-f','f32le','pipe:1'],input=b);return np.frombuffer(r,dtype='<f4').copy()
def meta(b):
 j=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json','pipe:0'],input=b));a=j['streams'][0];return int(a['sample_rate']),int(a['channels'])
def flac(a,r,c):return subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(r),'-ac',str(c),'-i','pipe:0','-c:a','flac','-sample_fmt','s16','-compression_level','5','-f','flac','pipe:1'],input=np.asarray(a,dtype='<f4').tobytes())
def sound(p):return decode((CAT/p).read_bytes(),sr,1)
def noise(n,lo,hi):
 x=rng.normal(size=n); x=sosfilt(butter(2,[lo,hi],btype='bandpass',fs=sr,output='sos'),x); return x/(np.sqrt(np.mean(x*x))+1e-9)
def fade(a,sec=.025):
 k=min(len(a)//2,int(sec*sr));f=np.linspace(0,1,k);a[:k]*=f;a[-k:]*=f[::-1];return a
def tone(t,f):return np.sin(2*np.pi*f*t)
def musical(n,d):
 t=np.arange(int(d*sr))/sr;x=np.zeros_like(t)
 def note(pos,f,dur,amp,typ='glass'):
  start=int(pos*sr);N=min(int(dur*sr),len(t)-start)
  if N<=0:return
  tt=np.arange(N)/sr; env=np.minimum(1,tt/.009)*np.exp(-tt/(dur*.32));
  z=tone(tt,f)+.35*tone(tt,f*2.01)+.14*tone(tt,f*3.99)
  if typ=='soft':z=tone(tt,f)+.21*tone(tt,2*f)+.07*tone(tt,3*f)
  x[start:start+N]+=amp*z*env
 if n in ['chime0','chime1','chime2']:
  f=[293.665,349.228,440][int(n[-1])];note(.02,f,d-.04,1)
 elif n.startswith('bell'):
  f=[130.81,174.61,220][int(n[-1])]; note(.02,f,d-.04,.7);note(.02,f*1.47,d-.04,.16);note(.02,f*2.74,d-.04,.18)
 elif n=='whistle':
  for i,f in enumerate([293.665,349.228,440,349.228,293.665,261.626]):
   pos=.35+i*1.31;j=int(pos*sr);tt=np.arange(min(int(.9*sr),len(x)-j))/sr;env=np.sin(np.pi*np.clip(tt/.9,0,1))**1.4;phase=2*np.pi*f*tt+0.6*np.sin(2*np.pi*5.3*tt);x[j:j+len(tt)]+=(np.sin(phase)+.09*np.sin(2*phase))*env
 elif n=='mbox':
  # Original five-note lock motif, not reconstructed from previous recording.
  for p,f in zip([.1,.65,1.2,1.75,2.3,3.4,4.1,4.85,5.7,6.6,7.9,8.75,9.45,10.35,11.6],[293.665,349.228,440,349.228,293.665,261.626,329.628,392,329.628,261.626,293.665,349.228,523.251,440,293.665]):note(p,f,1.65,.68 if p<3 else .55)
  for p,f in zip([.1,3.4,7.9,10.35],[146.832,130.813,110,146.832]):note(p,f,2.2,.23)
 elif n=='ball':x=(tone(t,850)+.2*tone(t,1700))*(.6+.4*tone(t,7))
 else:
  # Original dark ambient scores. Slow sparse minor/add9 harmonies, ride and combat rhythmic pulses.
  bpm={'mdark':60,'mride':112,'mfight':122}[n];beat=60/bpm;chords=[[55,82.407,110,130.813],[58.27,87.307,116.54,146.832],[49,73.416,98,123.471],[55,82.407,110,146.832]]
  for i,ch in enumerate(chords):
   a=i*d/4;b=(i+1)*d/4;sel=(t>=a)&(t<b);tt=t[sel]-a;dur=b-a;env=np.sin(np.pi*tt/dur)**.6
   for j,f in enumerate(ch):x[sel]+=(.16/(j+1))*np.sin(2*np.pi*f*tt+.18*np.sin(2*np.pi*.43*tt))*env
   for pos in np.arange(a,b,beat*(2 if n=='mdark' else .5)):
    if pos-a>.02:note(pos,ch[1]*2 if int(pos/beat)%3 else ch[2]*2,beat*1.7,.12 if n=='mdark' else .21,'soft')
  if n!='mdark':
   for pos in np.arange(0,d,beat):
    j=int(pos*sr);N=min(int(.27*sr),len(x)-j);tt=np.arange(N)/sr;x[j:j+N]+=.32*np.sin(2*np.pi*(46*tt+4*(1-np.exp(-tt*18))))*np.exp(-tt*16)
  x+=.013*noise(len(t),100,2800)
 return fade(x,.18)
def replacement(n,d,ch):
 core=loops.get(n,d);N=max(2,round(core*sr));t=np.arange(N)/sr; layers=[]; source=SFX.get(n,[])
 def tiled(y):
  if len(y)==0:return np.zeros(N)
  if n in loops or n in ('market','bar','wind','fire'):
   # overlap-add repeated CC0 sounds and offset repetitions, no frozen periodic clicks.
   y=fade(y.copy(),min(.18,len(y)/sr/5)); hop=max(1,int(len(y)*.72));out=np.zeros(N+len(y));
   for j in range(0,N,hop):out[j:j+len(y)]+=y*(.8+.2*rng.random())
   return out[:N]
  out=np.zeros(N);y=y[:N];out[:len(y)]=fade(y.copy(),.008);return out
 for k,p in enumerate(source):
  y=tiled(sound(p));layers.append(y/(np.sqrt(np.mean(y*y))+1e-7)*(.8/(k+1)))
 x=sum(layers,np.zeros(N))
 if n in ['chime0','chime1','chime2','bell0','bell1','bell2','whistle','mbox','ball','mdark','mride','mfight']:x=musical(n,core)
 elif n in ['cab','quad','mega','vault','nave','husk','draft','shimmer','tapehiss','charge','ring']:
  f={'cab':49,'quad':38,'mega':78,'vault':43,'nave':32,'husk':75,'draft':29,'shimmer':535,'tapehiss':110,'charge':97,'ring':1800}[n]
  if n=='tapehiss':x=.45*noise(N,500,9000)+.04*tone(t,60)
  elif n=='charge':x=(.5*noise(N,100,3800)+tone(t,f*(1+1.3*t/core))+.3*tone(t,2*f))*(.18+.82*t/core)*(1+.25*tone(t,32))
  elif n=='ring':x=(tone(t,f)+.2*tone(t,f*1.57))*np.exp(-t*2.3)
  elif n=='shimmer':x=.4*noise(N,1000,10000)+tone(t,f)*(0.4+.4*tone(t,4))
  else:x=.35*noise(N,50,1100)+.7*tone(t,f)+.28*tone(t,f*2.03)+.16*tone(t,f*3.07);x*=.7+.2*tone(t,2.1)+.1*tone(t,.31)
 elif n in ['market','bar','wind','fire']:x+=.22*noise(N,100,2500)
 if n in ('boot0','boot1','boot2','boot3','boot4'):x=sosfilt(butter(2,1400,fs=sr,output='sos'),x)
 if n in ('swoop','grab','rattle','zap'):x+=.08*noise(N,250,5000)*np.sin(np.pi*t/core)
 if n in loops:
  # Wrap exact loop core with repeated edge padding (existing start+duration contract).
  k=min(int(.07*sr),N//4); blend=np.linspace(0,1,k);edge=(x[:k]+x[-k:])/2;x[:k]=edge*(1-blend)+x[:k]*blend;x[-k:]=x[-k:]*(1-blend)+edge*blend
  p=int(.12*sr);full=max(N+p,round(d*sr)); x=np.resize(np.concatenate([x[-p:],x]),full) if full==N+p else np.concatenate([x[-p:],x,np.resize(x,full-N-p)])
 else:x=fade(x,.02)
 if ch==2:
  # Slight independent delayed texture in stereo beds; exact same authored tonal score.
  dly=round(.014*sr);y=np.roll(x,dly);return np.stack([x,.83*x+.17*y],axis=1)
 return x[:,None]
# Data sources and pack rebuild. Use exact decoded samples for every retained original/voice/foley; FLAC 16-bit once.
oldpacks={i:(SRC/f'audio/scene{i+1}.mp3').read_bytes() for i in set(v[0] for v in origidx.values())}; output={}; rights={}
# Sequential for reproducibility of procedural RNG; encode parallel later.
works=[]
for n,(i,a,l) in origidx.items():
 b=oldpacks[i][a:a+l];r,c=meta(b); orig=decode(b).reshape(-1,c);d=len(orig)/r
 if n in unresolved:
  y=replacement(n,d,c);r=sr;c=y.shape[1];target=max(.008,float(np.sqrt(np.mean(orig*orig)))); y*=target/(np.sqrt(np.mean(y*y))+1e-9); cap=max(.48,min(.95,float(np.max(abs(orig))))); y*=min(1,cap/(np.max(abs(y))+1e-9));y=np.asarray(y,dtype=np.float32)
  rows=[{'path':p,'sha256':hashlib.sha256((CAT/p).read_bytes()).hexdigest(),'license':'CC0-1.0'} for p in SFX.get(n,[])];rights[n]={'class':'original composition or procedural / sourced CC0 replacement','source':rows,'duration':len(y)/r,'replaces_unverified':True}
 elif n in known:
  score,p=known[n]; rel=p.split('package/public/sounds/')[-1];y=orig;rights[n]={'class':'inherited CC0 identified waveform','source':rel,'sha256':hashlib.sha256((CAT/rel).read_bytes()).hexdigest(),'match_score':score,'license':'CC0-1.0'}
 else:
  y=orig;rights[n]={'class':'locally generated original Qwen dialogue' if n.startswith('v_') else 'locally generated original procedural nonmusical SFX','source_pack':i+1,'source_slice_sha256':hashlib.sha256(b).hexdigest()}
 works.append((n,i,y,r,c));
 # Avoid retaining entire decoded collection in memory by bounded batches.
 if len(works)>=40 or n==list(origidx)[-1]:
  def enc(w):
   n,i,y,r,c=w;return n,i,flac(y,r,c),r,c,len(y)
  with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
   for name,j,payload,rate,ch,frames in ex.map(enc,works):output[name]=(j,payload);rights[name].update({'rate':rate,'channels':ch,'frames':frames,'encoded_sha256':hashlib.sha256(payload).hexdigest()})
  print('processed',len(output),flush=True);works=[]
# Repack cleanly without any stale original MP3 bytes or unused unsupported files.
newidx={}
for i in sorted(set(v[0] for v in output.values())):
 off=0;withfile=OUT/'audio'/f'scene{i+1}.flac'
 with withfile.open('wb') as f:
  for n,(j,payload) in output.items():
   if j!=i:continue
   f.write(payload);newidx[n]=[i,off,len(payload)];off+=len(payload)
 print(withfile.name,off,flush=True)
# Replace the full initial plus append assignments at end by a final canonical index override.
(OUT/'data.js').write_text(original+'\n// Commercial release candidate: self-contained native FLAC byte slices.\nPB.index = '+json.dumps(newidx,separators=(',',':'))+';\n')
(OUT/'rights/asset-register.json').write_text(json.dumps(rights,indent=2));print('done',len(newidx),sum(len(b) for _,b in output.values()),flush=True)
