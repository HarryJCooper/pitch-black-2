import os,sys,pathlib,json,time, numpy as np, mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
root=pathlib.Path('/tmp/pb2-paced-voice');out=root/'takes';base={x['id']:x for x in json.loads((root/'items.json').read_text())}
src=pathlib.Path('/tmp/pb2-tts/generate.py').read_text(); ns={};exec(src[src.index('styles={'):src.index('priority=')],ns);styles=ns['styles']
keys=sorted(base,key=lambda k:len(base[k]['text']));m=load_model('mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit')
for i in range(0,len(keys),8):
 ks=keys[i:i+8]; p=[styles[base[k]['speaker']]+' '+base[k]['intent']+'. Speak naturally and crisply. Pronounce every word clearly, including the first word, with a short pause after directional cues. No ad-libs, no additional words; keep all words intact.' + (' Clearly articulate and distinguish the word replays, as in plays again, with voiced final Z consonant.' if 'replays' in base[k]['text'] else '') + (' Clearly separate fill, or drain, as two distinct actions.' if k=='epbw06' else '') + (' Keep this line concise; no prolonged pauses or drawn out delivery.' if k in ['epd23','epbr10'] else '') for k in ks]
 mx.random.seed(771+i)
 for r in m.batch_generate(texts=[base[k]['text'] for k in ks],instructs=p,lang_code='english',stream=False,temperature=.5,max_tokens=512):
  k=ks[r.sequence_idx];a=np.asarray(r.audio,dtype=np.float32).reshape(-1);peak=np.max(np.abs(a));rms=np.sqrt(np.mean(a*a));gain=min(.82/peak,.105/max(rms,.00001));a=np.clip(a*gain,-.9,.9);write(out/(k+'.wav'),r.sample_rate,(a*32767).astype(np.int16));print('RETRY',k,len(a)/r.sample_rate,flush=True)
