"""Transcribe takes so a wrong or dropped word is caught before anyone hears it.

  python stealth/voice/check.py WHISPER_MODEL TAKES_JSON WAV_FOLDER [character ...]    writes heard.json beside TAKES_JSON
Needs mlx-audio, scipy and mlx-community/whisper-large-v3-turbo-asr-fp16. Takes already heard are skipped."""
import json,re,sys,difflib
from pathlib import Path
import numpy as np,mlx.core as mx
from scipy.io.wavfile import read
from scipy.signal import resample_poly
from mlx_audio.stt.utils import load_model
J,D=Path(sys.argv[2]),Path(sys.argv[3]);want=sys.argv[4:];T=json.loads(J.read_text());out=J.parent/'heard.json'
H=json.loads(out.read_text()) if out.exists() else {}
SAME={'draught':'draft','dunn':'done','dun':'done','fin':'finn','ok':'okay','1':'one','2':'two','3':'three','4':'four','5':'five'}  # sound the same
PHRASE=[("where've",'where have'),("tapping's stopped",'tapping stopped'),('200 met','two hundred met'),('metres','meters'),('alright','all right'),('watergate','water gate'),('weighed in','wade in')]
def norm(t):
    t=t.lower()
    for a,b in PHRASE:t=t.replace(a,b)
    return [SAME.get(w,w) for w in re.sub(r"[^a-z0-9 ]",'',t.replace('-',' ').replace("'",'')).split()]
def wrong(t,g):
    a,b=norm(t),norm(g);return sum(max(j-i,q-p) for op,i,j,p,q in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes() if op!='equal')
m=None
for k,t in T.items():
    if want and t['speaker'] not in want:continue
    if (H.get(k,{}).get('seed'),H.get(k,{}).get('engine'))==(t['seed'],t['engine']) and H[k].get('said')==t['text']:H[k]['wrong']=wrong(t['text'],H[k]['text']);continue
    m=m or load_model(sys.argv[1])
    r,a=read(D/f'{k}.wav');x=resample_poly(a.astype(np.float32)/32768,16000,r).astype(np.float32)
    g=m.generate(mx.array(x),language='en',temperature=0.0,condition_on_previous_text=False,verbose=None).text.strip()
    H[k]=dict(seed=t['seed'],engine=t['engine'],said=t['text'],wrong=wrong(t['text'],g),words=len(norm(t['text'])),text=g);out.write_text(json.dumps(H,indent=1,ensure_ascii=False)+'\n')
    if H[k]['wrong']:print(k,H[k]['wrong'],g,flush=True)
out.write_text(json.dumps(H,indent=1,ensure_ascii=False)+'\n');print('heard',len(H),'takes; clean',sum(h['wrong']==0 for h in H.values()))
