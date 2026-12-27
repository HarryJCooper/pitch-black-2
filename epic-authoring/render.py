import os,sys,pathlib,json,time, numpy as np, mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
base=pathlib.Path('/tmp/pb2-tts');root=pathlib.Path('/tmp/pb2-epic-voice'); manifests=pathlib.Path.home()/'Code/pitch-black-episode-2-epic/epic-manifests'; out=root/'takes'
src=(base/'generate.py').read_text(); ns={}; exec(src[src.index('styles={'):src.index('priority=')],ns); styles=ns['styles']
m=load_model('mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit')
seq=0;donefile=root/'stop_after_current'
while True:
 allitems={}
 for f in sorted(manifests.glob('*-lines.json')):
  try:d=json.loads(f.read_text())
  except Exception as e:print(f.name,repr(e),flush=True);continue
  for x in d:
   if x['id'] in allitems and allitems[x['id']]!=x:raise ValueError(x['id'])
   allitems[x['id']]=x
 (root/'manifest.json').write_text(json.dumps(list(allitems.values()),indent=2))
 pending=[x for x in allitems.values() if not (out/(x['id']+'.wav')).exists()]
 if not pending:
  print('WAIT',len(allitems),flush=True)
  if donefile.exists():break
  time.sleep(5);continue
 # A, then B, then C. Similar text lengths in each batch improve efficiency.
 pending.sort(key=lambda x:(x['id'][2],len(x['text'])))
 items=pending[:8]; ids=[x['id'] for x in items];start=time.time()
 assert all(x['speaker'] in styles for x in items),items
 prompts=[styles[x['speaker']]+(' Speak urgently when warning, as if over a radio.' if x['speaker']=='ear' else '')+' '+x['intent']+'. Read the provided dialogue exactly, with natural clear cadence. No extra words, interjections, laughter or ad-libs.' for x in items]
 print('BATCH',len(allitems)-len(pending),'/',len(allitems),ids,flush=True)
 try:
  mx.random.seed(885+seq)
  for r in m.batch_generate(texts=[x['text'] for x in items],instructs=prompts,lang_code='english',stream=False,temperature=.65,max_tokens=512):
   x=items[r.sequence_idx]; k=x['id'];a=np.asarray(r.audio,dtype=np.float32).reshape(-1);peak=float(np.max(np.abs(a)));dur=len(a)/r.sample_rate
   if not np.isfinite(a).all() or peak<.003 or dur<.25: raise ValueError((k,dur,peak))
   rms=float(np.sqrt(np.mean(a*a)));gain=min(.82/peak,.105/max(rms,.00001));a=np.clip(a*gain,-.9,.9)
   tmp=out/(k+'.tmp.wav');write(tmp,r.sample_rate,(a*32767).astype(np.int16));os.replace(tmp,out/(k+'.wav'));print('OK',k,round(dur,2),round(20*np.log10(max(rms*gain,1e-8)),1),flush=True)
  print('BATCH TIME',round(time.time()-start,1),flush=True)
  seq+=1
 except Exception as e: print('FAIL',repr(e),flush=True);break
