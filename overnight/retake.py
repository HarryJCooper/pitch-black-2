import json,pathlib,time,os,hashlib,numpy as np,mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
root=pathlib.Path(__file__).resolve().parent
out=pathlib.Path('/tmp/pb2-overnight-retakes');out.mkdir(exist_ok=True)
src=(root.parent/'authoring/generate_voice_design.py').read_text();ns={};exec(src[src.index('styles={'):src.index('priority=')],ns);styles=ns['styles']
items=json.loads((root/'lines.json').read_text());by={r['id']:r for r in items}
q=json.loads((root/'voice-quality.json').read_text())
select=[r['id'] for r in q if r['severity']>=5.8]
select+=['nu_k_radio','nb_r03','nc_p_valve','no_docs','nf_run_reason','nf_hand_trust','no_saved','nc_b_delivery']
select=list(dict.fromkeys(select))
manual={'no_queen':'One rapid urgent breath, no gap longer than 0.12 seconds; whole line in 1.5 to 2.3 seconds. Sharp recognition then command.','no_now':'Single crisp urgent command, just two words; articulate Hold tight, not a shout or any surrounding words.','no_dodge':'Brisk precise orientation instruction, smoothly linked like a friend warning while driving, emphasize left/right contrast. 130-170 words/minute.','na_f13':'Quietly reads a real docket under pressure, not spaced fragments. Coherent connected phrases; target around seven seconds, no dead air. Pronounce Force Nine clearly.','nc_p_shared':'Natural connected conversational warning, no silence mid-sentence, target 7-9 seconds.','nu_k_recognize':'Confused realization immediately, articulate the whole exact question, not uncertain mumbling.','nf_run_listen':'One word in a single quiet breath, then stop; no trailing breath or other voiced sound.','nf_run_reason':'Quiet firm decision, not rushing, conversational target 2.5–3 seconds.','nf_hand_trust':'Soft vulnerable question, let it land, about 1.3–2 seconds.','no_saved':'A small natural remembering statement in two to three seconds, not drawn out.','no_mother':'Uncanny close, one short pause after Listen, no other long silence.','nm_arcade_arrival':'Quietly guide a friend casually; natural conversational phrasing, no pauses between ordinary phrases.'}
rows=[]
for i in select:
 row=by[i];r={**row,'extraDirection':manual.get(i,'Use natural, connected conversational timing, no idle pause longer than half a second except a decisive emotional beat. Clearly articulate every word, no filler or extra syllables. Maintain the same character voice, no exaggerated drama.')}
 rows.append(r)
(root/'retake-lines.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
model='/tmp/pb2-tts/hf/hub/models--mlx-community--Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit/snapshots/5c390979e4b93af5f2932f90742ca99c7dd04687'
m=load_model(model)
for start in range(0,len(rows),4):
 group=rows[start:start+4];mx.random.seed(74141+start);t=time.time()
 for a in m.batch_generate(texts=[x['text'] for x in group],instructs=[styles[x['speaker']]+' '+x['direction']+' '+x['extraDirection']+' Deliver the exact words only, no other noise, no artificial rhythm.' for x in group],lang_code='english',stream=False,temperature=.48,max_tokens=512):
  row=group[a.sequence_idx];x=np.asarray(a.audio,dtype=np.float32).reshape(-1);peak=max(abs(x));assert np.isfinite(x).all() and peak>.003
  ix=np.flatnonzero(abs(x)>.006)
  if len(ix):x=x[max(0,ix[0]-int(a.sample_rate*.075)):min(len(x),ix[-1]+int(a.sample_rate*.13))]
  gain=min(.82/max(abs(x)),.105/max(np.sqrt(np.mean(x*x)),1e-5));x=np.clip(x*gain,-.9,.9)
  write(out/(row['id']+'.wav'),a.sample_rate,np.rint(x*32767).astype(np.int16))
  print('retake',row['id'],round(len(x)/a.sample_rate,2),flush=True)
 print('batch elapsed',round(time.time()-t,2),flush=True)
