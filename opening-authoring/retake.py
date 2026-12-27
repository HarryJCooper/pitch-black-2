import pathlib,json,os,sys,time,numpy as np,mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
root=pathlib.Path(__file__).resolve().parent
out=pathlib.Path('/tmp/pb2-opening-takes');out.mkdir(exist_ok=True)
items=json.loads((root/'lines.json').read_text())
items=[x for x in items if x[0] in ("op_choice","op_mission","op_hear")]
base={
 'sys':'A natural, warm, intimate British female radio narrator in her early thirties, calm, articulate, understated, no sing-song.',
 'finn':'A cheeky energetic young British man, light northern accent, warm grain and mischievous humour; spontaneous natural conversation.'
}
model='/tmp/pb2-tts/hf/hub/models--mlx-community--Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit/snapshots/5c390979e4b93af5f2932f90742ca99c7dd04687'
m=load_model(model)
for start in range(0,len(items),5):
 ix=items[start:start+5];mx.random.seed(1221+start)
 for r in m.batch_generate(texts=[v[2] for v in ix],instructs=[base[v[1]]+' '+v[3]+' Read the supplied words exactly, no added interjections or sound effects.' for v in ix],lang_code='english',stream=False,temperature=.63,max_tokens=512):
  k=ix[r.sequence_idx][0];a=np.asarray(r.audio,dtype=np.float32).reshape(-1);p=float(np.max(abs(a)));rms=float(np.sqrt(np.mean(a*a)));assert np.isfinite(a).all() and p>.003
  # Trim leading and trailing generated silence (preserve short breath/tail).
  hot=np.flatnonzero(abs(a)>.006)
  if len(hot):a=a[max(0,hot[0]-int(r.sample_rate*.06)):min(len(a),hot[-1]+int(r.sample_rate*.11))]
  g=min(.82/p,.10/max(rms,.00001));a=np.clip(a*g,-.9,.9)
  write(out/(k+'.wav'),r.sample_rate,np.rint(a*32767).astype(np.int16))
  print(k,len(a)/r.sample_rate,flush=True)
