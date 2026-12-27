import json, pathlib, time, os, re, numpy as np, mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
root=pathlib.Path('/tmp/pb2-tts'); out=root/'takes'; out.mkdir(exist_ok=True)
base=json.loads((root/'lines.json').read_text())
manifest=json.loads(pathlib.Path.home().joinpath('Code/pitch-black-episode-2-combat-voices/combat-lines.json').read_text())
for item in manifest:base[item['id']]=[item['speaker'],item['text']]
styles={
'sys':'A natural, warm, intimate British female radio narrator in her early thirties, calm, articulate, understated, no sing-song.',
'finn':'A cheeky energetic young British man, light northern accent, warm grain and mischievous humour; spontaneous natural conversation.',
'ear':'A cheeky energetic young British man, light northern accent, warm grain and mischievous humour; spontaneous natural conversation.',
'pro':'A grounded British young adult man with a lower mid-register, slightly tired, dry wit, quietly brave; close-mic natural restrained acting.',
'lar':'A confident practical British woman in her thirties, rich lower-mid voice, clear, warm, firm, athletic and grounded; friendly instructor without theatrical exaggeration.',
'mum':'An uncanny older British woman, low soft intimate breathy voice, controlled and faintly menacing; understated, not cartoonish.',
'mask':'A severe British middle-aged man, low dark resonant baritone, measured pace and controlled authority; intimidating without yelling.',
'cha':'A British young man with light tenor, earnest, emotionally vulnerable and softly spoken, conversational natural acting.',
'tan':'A formal cold British male public address announcer, mid-low voice, clipped measured enunciation, authoritarian but human.',
'v1':'A lively older British female street vendor, warm bright voice, wry humorous market call.',
'v2':'A friendly middle-aged British male street vendor, dry banter, a little nasal, quick conversational cadence.',
'v3':'An excited gruff middle-aged British man selling food at an outdoor market, warm lower mid-register.',
'pre':'A somber older British male preacher, low resonant measured delivery, restrained rather than theatrical.',
'bnc':'A skeptical British male bouncer, medium-low gravelly voice, deadpan, brief and matter-of-fact.',
'la':'A young British male, quietly uncertain, intimate whispered conversation.',
'lb':'A young British male, slightly higher lighter register, hushes his friend, whispering natural conversation.',
'sla':'An eccentric charismatic middle-aged British man, warm, rounded, slightly raspy voice, verbal agility and witty spontaneous delivery.',
'w1':'A flat almost mechanical British male guard voice with dry restrained humour; still human articulation.',
'w2':'A younger male British guard, clipped nasal voice, dry bureaucratic affect.',
'bel':'A weary older British male church worker, dry and mildly exasperated, natural conversation.',
'husk':'A distressed breathy British adult male, low broken voice, hoarse and restrained rather than exaggerated.',
'tape':'A soft formal British female archival speaker, measured restrained delivery, slightly older, natural diction.',
'seller':'A warm middle-aged British woman, friendly and expressive natural street-market conversation.',
'courier':'A brisk British young male, slightly breathless, everyday natural speech.',
'passer':'A quiet conversational British woman, middle register, speaking naturally to someone nearby.',
'archivist':'A solemn older British man, gentle low slightly gravelly voice, intimate measured speech.',
}
priority=lambda k: 0 if k.startswith('cf') else 1 if k.startswith(('lw_','cal_','nav')) else 2 if base[k][0] in ('sys','pro','finn','ear','lar','mask','mum','cha') else 3
def prompt(k):
 s,t=base[k]; x=styles.get(s,styles['sys'])
 if k.startswith('cf'):
  item=next(i for i in manifest if i['id']==k); x+=' '+item['intent']
 elif s=='ear':x+=' Speak urgently when warning, as if over a radio.'
 elif '?' in t or '!' in t: x+=' Let meaning guide the emphasis naturally; no overacting.'
 return x
def key(k): return (priority(k),len(base[k][1]))
keys=sorted(base,key=key); (root/'all-lines.json').write_text(json.dumps(base))
m=load_model('mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit')
print('LOADED',len(keys),flush=True)
keys=[k for k in keys if not (out/(k+'.wav')).exists()]
for start in range(0,len(keys),8):
 ks=keys[start:start+8]; stamp=time.time(); print('BATCH',start,ks,flush=True)
 try:
  mx.random.seed(992+start)
  for r in m.batch_generate(texts=[base[k][1] for k in ks],instructs=[prompt(k) for k in ks],lang_code='english',stream=False,temperature=0.75,max_tokens=512):
   k=ks[r.sequence_idx]; a=np.asarray(r.audio,dtype=np.float32).reshape(-1); peak=np.max(np.abs(a)); dur=len(a)/r.sample_rate
   if not np.isfinite(a).all() or peak<.003 or dur<.25: raise ValueError(f'bad audio {k} {dur} {peak}')
   # Leave room for consonant attack and natural tails; optimize peak and RMS without compressing dynamics.
   rms=np.sqrt(np.mean(a*a)); gain=min(.82/peak,.105/max(rms,.00001)); a=np.clip(a*gain,-.9,.9)
   target=out/(k+'.wav'); temp=out/(k+'.tmp.wav')
   write(temp,r.sample_rate,(a*32767).astype(np.int16)); os.replace(temp,target)
   print('OK',k,round(dur,2),round(20*np.log10(max(rms*gain,1e-8)),1),flush=True)
  print('BATCH TIME',round(time.time()-stamp,1),flush=True)
 except Exception as e:
  print('FAIL',ks,repr(e),flush=True); break
