"""What the other checks share: reading a recording, splitting it into bands as an ear roughly does, and finding speech.
Everything is measured from the finished stereo sound, so it works on any build of any game."""
import json,re,subprocess,sys,numpy as np
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
SR=24000;HOP=240;WIN=480;FPS=SR//HOP            # a frame every 10 ms
EDGES=np.geomspace(75,11000,16);NB=len(EDGES)-1;MID=np.sqrt(EDGES[1:]*EDGES[:-1])
FLOOR=-78.                                       # dB a band: anything quieter can't be heard under the rest
MODELS=Path(__file__).resolve().parent/'models'
db=lambda p:10*np.log10(np.maximum(p,10**(FLOOR/10)))
def aweight(f):
    f=np.maximum(f,1.)**2;return 1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2))
AW=aweight(MID)**2
def load(f,start=0,dur=None,sr=SR,ch=2):
    c=['ffmpeg','-v','error']+(['-ss',f'{start:.3f}'] if start else [])+(['-t',f'{dur:.3f}'] if dur else [])
    if str(f).endswith('.pcm'):                  # pass8/record.sh writes bare 16-bit samples; how many a second is in rate.txt
        r=Path(f).with_name('rate.txt');rate=int(r.read_text()) if r.exists() else 48000
        c+=['-f','s16le','-ar',str(rate),'-ac','2']
    x=np.frombuffer(subprocess.run(c+['-i',str(f),'-f','f32le','-ac',str(ch),'-ar',str(sr),'-'],capture_output=True,check=True).stdout,np.float32)
    return x.reshape(-1,ch).copy() if ch>1 else x.copy()
class Bands:
    """Power in each band, left and right, and how alike the two ears are. p: frames x bands x 2, c: the cross term."""
    def __init__(s,x):
        n=max(1,(len(x)-WIN)//HOP+1);x=np.pad(x,((0,max(0,WIN-len(x))),(0,0)));w=np.hanning(WIN).astype(np.float32);hz=np.fft.rfftfreq(WIN,1/SR)
        B=np.stack([(hz>=a)&(hz<b) for a,b in zip(EDGES,EDGES[1:])]).astype(np.float32);k=2/(w**2).sum()/WIN
        s.p=np.zeros((n,NB,2),np.float32);s.c=np.zeros((n,NB),np.complex64);i=np.arange(WIN)
        for a in range(0,n,4000):
            f=np.arange(a,min(n,a+4000));X=np.fft.rfft(x[f[:,None]*HOP+i]*w[None,:,None],axis=1).astype(np.complex64)
            s.p[f]=np.einsum('fkc,bk->fbc',abs(X)**2,B)*k;s.c[f]=np.einsum('fk,bk->fb',X[:,:,0]*X[:,:,1].conj(),B)*k
        s.n=n;s.m=s.p.mean(2);s.loud=db((s.m*AW).sum(1))        # loudness near enough, dB
_vad=None
def speech(x16):
    """Chance of speech, a value every 32 ms (Silero VAD, MIT)."""
    import onnxruntime as ort
    global _vad
    with LOCK:
     if _vad is None:
        o=ort.SessionOptions();o.intra_op_num_threads=o.inter_op_num_threads=1;_vad=ort.InferenceSession(str(need('silero_vad.onnx')),o)
    # many stretches side by side, which is far quicker than one long one
    N=512;x=x16/max(1e-4,np.percentile(abs(x16),99.5))*.35 if len(x16) else x16;n=len(x)//N
    if not n:return np.zeros(0)
    seg=min(n,900);k=-(-n//seg);lead=20;pad=np.concatenate([np.zeros(lead*N+64,np.float32),x[:n*N],np.zeros((k*seg-n)*N,np.float32)]).astype(np.float32)
    st=np.zeros((2,k,128),np.float32);out=np.zeros((k,seg),np.float32);base=np.arange(k)*seg*N
    for t in range(seg+lead):
        a=base+t*N;f=np.stack([pad[q:q+N+64] for q in a]);y,st=_vad.run(None,{'input':f,'state':st,'sr':np.array(16000,np.int64)})
        if t>=lead:out[:,t-lead]=y[:,0]
    return out.reshape(-1)[:n]
def spans(on,step,join=.35,least=.25):
    """Runs of True, as seconds, with short gaps closed."""
    d=np.flatnonzero(np.diff(np.concatenate([[0],on.astype(int),[0]])));r=[[a*step,b*step] for a,b in zip(d[::2],d[1::2])];o=[]
    for a,b in r:
        if o and a-o[-1][1]<join:o[-1][1]=b
        else:o.append([a,b])
    return [(a,b) for a,b in o if b-a>=least]
GET={'silero_vad.onnx':'https://huggingface.co/onnx-community/silero-vad/resolve/main/onnx/model.onnx','ecapa.onnx':'https://huggingface.co/Wespeaker/wespeaker-voxceleb-ecapa-tdnn512/resolve/main/voxceleb_ECAPA512.onnx'}
import threading
LOCK=threading.Lock()
def need(n):
    f=MODELS/n
    if not f.exists():
        MODELS.mkdir(exist_ok=True);t=f.with_suffix('.part');subprocess.run(['curl','-sfL','-o',str(t),GET[n]],check=True);t.rename(f)
    return f
class Place:
    def __init__(s,name,file,start=0,dur=None,lines=(),cues=(),key=''):
        s.name=name;s.file=file;s.start=start;s.dur=dur;s.lines=list(lines);s.cues=list(cues);s.key=key
    def hear(s):
        x=load(s.file,s.start,s.dur);s.dur=len(x)/SR;s.b=Bands(x);s.peak=float(abs(x).max()) if len(x) else 0
        from scipy.signal import resample_poly
        v=speech(resample_poly(x.mean(1),2,3).astype(np.float32));s.talk=spans(v>.35,.032)
        s.on=np.zeros(s.b.n,bool)                # speech, with a little room either side
        for a,b in s.talk:s.on[max(0,int((a-.15)*FPS)):int((b+.45)*FPS)]=True
        return s
def find(src):
    """Works out what it was given: one recording with chapters, a folder from stealth/tests/all.sh, or one from pass8/record.sh."""
    src=Path(src);out=[]
    if src.is_file():
        j=json.loads(subprocess.run(['ffprobe','-v','error','-show_chapters','-show_format','-of','json',str(src)],capture_output=True,text=True,check=True).stdout)
        for c in j.get('chapters',[]):
            a,b=float(c['start_time']),float(c['end_time']);out.append(Place(c['tags']['title'],src,a,b-a))
        side=src.with_suffix('.places.json')     # or a list: [{"name","start","end"}]
        if side.exists():out=[Place(p['name'],src,p['start'],p['end']-p['start']) for p in json.loads(side.read_text())]
        return out or [Place(src.stem,src,0,None)]
    if list(src.glob('log-*.jsonl')):            # episode 2: a chapter to a file, and a log of every sound
        info=src/'log-names.jsonl';info=json.loads(info.read_text().splitlines()[0]) if info.exists() else dict(names=[],order=[])
        order=info['order'] or [0,1,11,12,2,3,13,4,14,5,15,6,16,19,7,17,18,8,9,10]
        for f in sorted([p for p in src.glob('*.pcm') if p.stem.isdigit()],key=lambda p:order.index(int(p.stem)) if int(p.stem) in order else 99):
            log=src/f'log-{f.stem}.jsonl';rows=[json.loads(l) for l in log.read_text().splitlines()] if log.exists() else []
            snd=[r for r in rows if r[1]!='MODE'];name=dict(enumerate(info['names'])).get(int(f.stem),f.stem)
            out.append(Place(name,f,cues=[(r[0],r[1]) for r in snd if not r[1].startswith('v_') and not r[7]],lines=[(r[0],r[6],r[1]) for r in snd if r[1].startswith('v_')],key=f.stem))
        return out
    for f in sorted([p for p in src.glob('*.wav') if p.stem.isdigit()],key=lambda p:int(p.stem)):   # the stealth version
        log=json.loads(f.with_suffix('.json').read_text());L=next(x for x in log if 'title' in x)
        out.append(Place(L['title'],f,dur=L['len'],lines=[(x['t'],0,x['cap']) for x in log if 'cap' in x],cues=[(x['t'],x['e']+(':'+x['room'] if x.get('room') else '')) for x in log if x.get('e')],key=f.stem))
    if not out:sys.exit(f'Nothing I know how to read in {src}')
    return out
