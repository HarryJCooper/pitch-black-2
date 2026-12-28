"""Keep the best take of each line and write stealth/voice/picks/KEY.flac (48 kHz mono) and picks.json.

  python stealth/voice/pick.py QWEN_BASE_MODEL [key ...]
A take must have every word right. Of those, the closest to the character's reference by speaker embedding
wins, less a penalty for a pace far from that character's usual one or a long hole in the middle.
Lines with no clean take are listed, not written. output/stealth-voice/force.json {key: n} overrides."""
import json,subprocess,sys,tempfile
from pathlib import Path
import numpy as np,mlx.core as mx
from scipy.io.wavfile import read,write
from scipy.signal import resample_poly
from mlx_audio.tts.utils import load_model
V=Path(__file__).parent;O=V.parents[1]/'output/stealth-voice';P=V/'picks';P.mkdir(exist_ok=True)
T=json.loads((O/'takes.json').read_text());H=json.loads((O/'heard.json').read_text());L=json.loads((V/'lines.json').read_text())
F=json.loads((O/'force.json').read_text()) if (O/'force.json').exists() else {}
S=O/'scores.json';C=json.loads(S.read_text()) if S.exists() else {}
m=load_model(sys.argv[1]);want=sys.argv[2:]
def load(p):
    r,a=read(p);return r,a.astype(np.float32)/32768
def emb(r,x):
    e=np.asarray(m.extract_speaker_embedding(mx.array(resample_poly(x,24000,r).astype(np.float32)),sr=24000).astype(mx.float32)).ravel();return e/np.linalg.norm(e)
def span(r,x):
    w=int(.01*r);e=np.sqrt(np.convolve(x*x,np.ones(w)/w,'same'));on=np.where(e>e.max()*.02)[0]
    return on[0],on[-1],max(np.diff(on).max()/r if len(on)>1 else 0,0)
refs={}
for k,t in T.items():
    if C.get(k,{}).get('seed')==t['seed'] and C[k]['engine']==t['engine']:continue
    w=t['speaker']
    if w not in refs:refs[w]=emb(*load(O/f'ref-{w}.wav'))
    r,x=load(O/f'takes/{k}.wav');i,j,hole=span(r,x);C[k]=dict(seed=t['seed'],engine=t['engine'],similar=round(float(refs[w]@emb(r,x[i:j])),3),speech=round((j-i)/r,2),hole=round(float(hole),2))
S.write_text(json.dumps(C,indent=1)+'\n')
rate=lambda k:len(T[k]['text'].split())/max(.2,C[k]['speech'])
usual={w:np.median([rate(k) for k in T if T[k]['speaker']==w]) for w in {t['speaker'] for t in T.values()}}
J=P/'picks.json';out=json.loads(J.read_text()) if J.exists() else {};bad=[]
for key,(who,text) in L.items():
    if want and key not in want:continue
    c=[k for k in T if T[k]['line']==key and T[k]['text']==text and H.get(k,{}).get('seed')==T[k]['seed'] and H[k]['wrong']==0]
    if key in F:c=[f'{key}-{F[key]}']
    if not c:bad.append(key);continue
    score=lambda k:C[k]['similar']-.12*abs(np.log(rate(k)/usual[who]))-.1*max(0,C[k]['hole']-.9)
    k=max(c,key=score);r,x=load(O/f'takes/{k}.wav');i,j,_=span(r,x);i,j=max(0,i-int(.04*r)),min(len(x),j+int(.12*r));y=x[i:j].copy()
    f=int(.006*r);y[:f]*=np.linspace(0,1,f);g=int(.05*r);y[-g:]*=np.linspace(1,0,g)
    with tempfile.TemporaryDirectory() as d:
        write(d+'/a.wav',r,np.rint(y*32767).astype('<i2'));subprocess.run(['ffmpeg','-v','error','-y','-i',d+'/a.wav','-ar','48000','-ac','1','-sample_fmt','s16',str(P/f'{key}.flac')],check=True)
    out[key]=dict(speaker=who,text=text,take=int(k.rsplit('-',1)[1]),engine=T[k]['engine'],seconds=round(len(y)/r,2),similar=C[k]['similar'])
J.write_text(json.dumps({k:out[k] for k in L if k in out},indent=1,ensure_ascii=False)+'\n')
print('picked',len(out),'of',len(L),'no clean take:',bad)
