import json,pathlib,time,sys,os,hashlib,numpy as np,mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
root=pathlib.Path(__file__).resolve().parent
out=pathlib.Path('/tmp/pb2-overnight-voices');out.mkdir(exist_ok=True)
src=(root.parent/'authoring/generate_voice_design.py').read_text();ns={};exec(src[src.index('styles={'):src.index('priority=')],ns);styles=ns['styles']
items=json.loads((root/'lines.json').read_text());assert all(x['speaker'] in styles for x in items)
def stamp(x):return hashlib.sha256(json.dumps(x,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
def pending(x):
 f=out/(x['id']+'.wav'); mark=out/(x['id']+'.stamp')
 return not(f.exists() and mark.exists() and mark.read_text()==stamp(x))
todo=sorted((x for x in items if pending(x)),key=lambda x:len(x['text']))
if not todo:print('all existing takes match exact manifest');sys.exit(0)
model='/tmp/pb2-tts/hf/hub/models--mlx-community--Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit/snapshots/5c390979e4b93af5f2932f90742ca99c7dd04687'
m=load_model(model)
for start in range(0,len(todo),6):
 rows=todo[start:start+6]; mx.random.seed(2904+start+int(os.getenv('SEED_OFFSET','0')));t=time.time()
 print('batch',start,[x['id'] for x in rows],flush=True)
 for r in m.batch_generate(texts=[x['text'] for x in rows],instructs=[styles[x['speaker']]+' '+x['direction']+' Deliver the words exactly, naturally and clearly. No other words, no noises or laughter, no artificial rhythm.' for x in rows],lang_code='english',stream=False,temperature=.58,max_tokens=512):
  row=rows[r.sequence_idx];k=row['id'];a=np.asarray(r.audio,dtype=np.float32).reshape(-1)
  peak=np.max(np.abs(a));assert np.isfinite(a).all() and peak>.003
  ix=np.flatnonzero(abs(a)>.006)
  if len(ix):a=a[max(0,ix[0]-int(r.sample_rate*.075)):min(len(a),ix[-1]+int(r.sample_rate*.13))]
  rms=np.sqrt(np.mean(a*a));g=min(.82/peak,.105/max(rms,1e-5));a=np.clip(a*g,-.9,.9)
  write(out/(k+'.wav'),r.sample_rate,np.rint(a*32767).astype(np.int16));(out/(k+'.stamp')).write_text(stamp(row))
  print('OK',k,round(len(a)/r.sample_rate,2),flush=True)
 print('batch elapsed',round(time.time()-t,2),flush=True)
