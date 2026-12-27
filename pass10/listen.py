"""Transcribe the takes in output/voices so a garbled or dropped word is caught before anyone hears it.
uv run --no-project --python 3.12 --with openai-whisper --with scipy python pass10/listen.py [part parts]"""
import json,re,difflib,sys
from pathlib import Path
import whisper,numpy as np
from scipy.io.wavfile import read
R=Path(__file__).resolve().parents[1];O=R/'output/voices';takes=json.loads((O/'takes.json').read_text());part,parts=(int(x) for x in (sys.argv[1:3] or (0,1)));out=O/f'heard-{part}.json'
heard=json.loads(out.read_text()) if out.exists() else {}
m=whisper.load_model('large-v3-turbo');norm=lambda t:re.sub(r"[^a-z' ]",'',t.lower().replace('-',' ')).split()
for k,t in list(takes.items())[part::parts]:
    if heard.get(k,{}).get('seed')==t['seed']:continue
    r,a=read(O/(k+'.wav'));x=a.astype(np.float32)/32768;n=int(len(x)*16000/r);x=np.interp(np.arange(n)*r/16000,np.arange(len(x)),x).astype(np.float32)
    g=m.transcribe(x,language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
    heard[k]=dict(seed=t['seed'],text=g,match=round(difflib.SequenceMatcher(None,norm(t['text']),norm(g)).ratio(),3))
    out.write_text(json.dumps(heard,indent=1)+'\n');print(k,heard[k]['match'],t['similar'],t['seconds'],g,flush=True)
