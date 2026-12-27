import os,sys,json,pathlib,time, numpy as np, mlx.core as mx
from scipy.io.wavfile import write
from mlx_audio.tts.utils import load_model
root=pathlib.Path('/tmp/pb2-tts');base=json.loads((root/'all-lines.json').read_text());out=root/'takes'
# Pull casting prompts from generator file without executing its generation.
src=(root/'generate.py').read_text();part=src[src.index('styles={'):src.index('priority=')];ns={};exec(part,ns);styles=ns['styles']
styles["mask"]="A mature British male actor, low resonant voice. Deliver a short clear spoken warning in one breath, brisk articulation, no yelling, no drawled vowels, no growling, no sound effects.";keys=sys.argv[1:];m=load_model('mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit');mx.random.seed(118)
t=time.time();print('rerender',keys,flush=True)
for r in m.batch_generate(texts=[base[k][1] for k in keys],instructs=[styles.get(base[k][0],styles['sys'])+" Read the provided dialogue exactly, accurately and clearly, with natural cadence. No laughter, no extra interjections, no ad-libs or extra words. Do not omit any words." for k in keys],lang_code='english',stream=False,temperature=.5,max_tokens=512):
 k=keys[r.sequence_idx]; a=np.asarray(r.audio,dtype=np.float32).reshape(-1);peak=np.max(np.abs(a));rms=np.sqrt(np.mean(a*a));g=min(.82/peak,.105/max(rms,.00001));a=np.clip(a*g,-.9,.9)
 f=out/(k+'.retry.wav');write(f,r.sample_rate,(a*32767).astype(np.int16));print('RETRY',k,len(a)/r.sample_rate,flush=True)
