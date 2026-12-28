"""Transcribe takes so a wrong or dropped word is caught before anyone hears it.

  python stealth/voice/check.py TAKES_JSON WAV_FOLDER    writes heard.json beside TAKES_JSON
Needs openai-whisper (large-v3-turbo) and scipy. Takes already heard are skipped."""
import json,re,sys,difflib
from pathlib import Path
import whisper,numpy as np
from scipy.io.wavfile import read
from scipy.signal import resample_poly
J,D=Path(sys.argv[1]),Path(sys.argv[2]);T=json.loads(J.read_text());out=J.parent/'heard.json'
H=json.loads(out.read_text()) if out.exists() else {}
norm=lambda t:re.sub(r"[^a-z0-9 ]",'',t.lower().replace('-',' ').replace("'",'')).split()
m=whisper.load_model('large-v3-turbo')
for k,t in T.items():
    if (H.get(k,{}).get('seed'),H.get(k,{}).get('engine'))==(t['seed'],t['engine']):continue
    r,a=read(D/f'{k}.wav');x=resample_poly(a.astype(np.float32)/32768,16000,r).astype(np.float32)
    g=m.transcribe(x,language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
    a,b=norm(t['text']),norm(g);wrong=sum(max(j-i,q-p) for op,i,j,p,q in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes() if op!='equal')
    H[k]=dict(seed=t['seed'],engine=t['engine'],wrong=wrong,words=len(a),text=g);out.write_text(json.dumps(H,indent=1,ensure_ascii=False)+'\n')
    print(k,wrong,g if wrong else 'ok',flush=True)
