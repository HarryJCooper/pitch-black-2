import json,sys,numpy as np,soundfile as sf
from pathlib import Path
from kokoro_onnx import Kokoro
V=Path('/home/user/w/pitch-black-2/stealth/voice');L=json.loads((V/'lines.json').read_text());H=json.loads((V/'how.json').read_text())
(V/'stand').mkdir(exist_ok=True);n,m=int(sys.argv[1]),int(sys.argv[2])
k=Kokoro('/tmp/kk/k.onnx','/tmp/kk/v.bin');VO=dict(li=('bm_george',.88),pike=('bm_fable',1.05),sister=('bf_emma',1),moss=('bm_lewis',.85),nun=('bf_isabella',1),sys=('bf_lily',1))
for i,key in enumerate(H):
    if i%m!=n:continue
    w,t=L[key]
    import os,hashlib;hh=hashlib.md5(t.encode()).hexdigest();mk=f'/tmp/kk/{key}.md5'
    if os.path.exists(mk) and open(mk).read()==hh and (V/f'stand/{key}.flac').exists():continue
    open(mk,'w').write(hh);v,s=VO[w];a,sr=k.create(t,voice=v,speed=s,lang='en-gb');sf.write(V/f'stand/{key}.flac',a/abs(a).max()*.8,sr)
