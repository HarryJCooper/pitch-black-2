"""Compare OUR entirely synthetic cast to its own approved original anchors.
Cosine similarity is a model feature, never a subjective acting judgment.
Does not identify a real person and does not change gameplay files."""
from pathlib import Path
import json,hashlib,numpy as np,mlx.core as mx,wave
from mlx_audio.tts.utils import load_model
root=Path(__file__).resolve().parent
base=Path('/tmp/pb2-tts');exact=json.loads((base/'all-lines.json').read_text());fresh=json.loads((root/'lines.json').read_text())
modelpath=Path('/Volumes/EXTERNAL/Pitch Black QA recordings 2026-12-26/model-cache/models--mlx-community--Qwen3-TTS-12Hz-1.7B-Base-4bit/snapshots/37e955a1deb861c088ae5f3a67043185f3d1a60c')
assert 'license: apache-2.0' in (modelpath/'README.md').read_text()
m=load_model(str(modelpath))
anchors={'finn':['r2l','r2s'],'pro':['a3'],'lar':['q4l'],'mask':['dt4','d1'],'cha':['e4'],'mum':['i5','u2'],'tape':['x1','x2']}
def role(s):return 'finn' if s in ['finn','ear'] else s
def emb(p):
 with wave.open(str(p)) as f:
  assert f.getframerate()==24000 and f.getnchannels()==1
  a=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768
 # Bound only pathological silence tails; reference embeddings never shipped as audio.
 if len(a)>24000*17:a=a[:24000*17]
 e=np.asarray(m.extract_speaker_embedding(mx.array(a),sr=24000),dtype=np.float32).ravel();return e/np.linalg.norm(e)
bank={};notes={}
for k,ids in anchors.items():
 bank[k]=[];notes[k]=[]
 for i in ids:
  p=base/'takes'/f'{i}.wav'
  if not p.exists() or i not in exact or role(exact[i][0])!=k:continue
  bank[k].append(emb(p));notes[k].append(dict(id=i,text=exact[i][1],sha256=hashlib.sha256(p.read_bytes()).hexdigest()))
 assert bank[k],k
means={k:np.mean(v,axis=0) for k,v in bank.items()}
means={k:v/np.linalg.norm(v) for k,v in means.items()}
report=[]
for row in fresh:
 k=role(row['speaker'])
 if k not in bank:continue
 p=Path('/tmp/pb2-overnight-voices')/(row['id']+'.wav')
 if not p.exists():continue
 e=emb(p);score=float(e@means[k]);other=max((float(e@v),u) for u,v in means.items() if u!=k)
 r={'id':row['id'],'speaker':row['speaker'],'score':score,'nearestOther':other[1],'otherScore':other[0],'margin':score-other[0],'text':row['text'],'direction':row['direction'],'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
 report.append(r)
 print(row['id'],round(score,4),round(r['margin'],4),flush=True)
 if len(report)%12==0:(root/'cast-consistency.json').write_text(json.dumps({'anchors':notes,'rows':report},indent=2))
(root/'cast-consistency.json').write_text(json.dumps({'anchors':notes,'rows':report},indent=2))
print('Audited',len(report),'synthetic clips')
