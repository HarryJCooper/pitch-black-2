"""Local experiment using ONLY our original synthetic voices as references.
Never changes selected shipping audio. Log similarity as a model metric,
not subjective performance or real-person identity."""
from pathlib import Path
import json,hashlib,numpy as np,mlx.core as mx,wave
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
root=Path(__file__).resolve().parent
base=Path('/tmp/pb2-tts')
exact=json.loads((base/'all-lines.json').read_text())
fresh={x['id']:x for x in json.loads((root/'lines.json').read_text())}
modelpath=Path('/Volumes/EXTERNAL/Pitch Black QA recordings 2026-12-26/model-cache/models--mlx-community--Qwen3-TTS-12Hz-1.7B-Base-4bit/snapshots/37e955a1deb861c088ae5f3a67043185f3d1a60c')
assert 'license: apache-2.0' in (modelpath/'README.md').read_text()
m=load_model(str(modelpath));out=Path('/tmp/pb2-synthetic-anchor-audition');out.mkdir(exist_ok=True)
rows=[]
def samples(p):
 with wave.open(str(p)) as f:
  assert f.getframerate()==24000 and f.getnchannels()==1
  a=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768;return a
def embed(a):
 e=np.asarray(m.extract_speaker_embedding(mx.array(a),sr=24000),dtype=np.float32).ravel();return e/np.linalg.norm(e)
for i,(anchor,target) in enumerate([('r2l','nf_finn_motor'),('a3','nf_run_reason'),('q4l','nf_lara_listen'),('e4','nf_charlie_stair'),('i5','no_memory')]):
 ref=base/'takes'/f'{anchor}.wav'
 current=Path('/tmp/pb2-overnight-voices')/(target+'.wav')
 role,transcript=exact[anchor];assert role==fresh[target]['speaker'] or {role,fresh[target]['speaker']}=={'finn','ear'}
 print('Audition',role,anchor,target,flush=True)
 mx.random.seed(731+i)
 rs=list(m.generate(text=fresh[target]['text'],ref_audio=str(ref),ref_text=transcript,lang_code='english',temperature=.58,max_tokens=512,stream=False))
 assert rs and len({r.sample_rate for r in rs})==1 and rs[0].sample_rate==24000
 a=np.concatenate([np.asarray(r.audio,dtype=np.float32).reshape(-1) for r in rs]);assert np.isfinite(a).all() and np.max(abs(a))>.003
 gain=min(.82/np.max(abs(a)),.105/max(np.sqrt(np.mean(a*a)),1e-5));a=np.clip(a*gain,-.9,.9)
 new=out/f'{target}-clone-{anchor}.wav';write(new,24000,np.rint(a*32767).astype(np.int16))
 refE=embed(samples(ref));curE=embed(samples(current));newE=embed(a)
 row=dict(id=target,anchor=anchor,speaker=role,expected=fresh[target]['text'],referenceText=transcript,referenceSHA256=hashlib.sha256(ref.read_bytes()).hexdigest(),currentSHA256=hashlib.sha256(current.read_bytes()).hexdigest(),candidateSHA256=hashlib.sha256(new.read_bytes()).hexdigest(),candidate=str(new),currentSeconds=len(samples(current))/24000,candidateSeconds=len(a)/24000,currentCosine=float(refE@curE),candidateCosine=float(refE@newE),modelRevision='37e955a1deb861c088ae5f3a67043185f3d1a60c')
 rows.append(row);(root/'clone-audition.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n');print(row,flush=True)
