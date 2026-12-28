"""Checks spoken lines before they go in the game: how clean and natural each sounds, whether the words come through,
and whether two characters could be taken for the same person.
  python3 soundcheck/voices.py REPO [--only names.txt]     episode 2, or the stealth version with REPO/stealth
Scores: Distill-MOS (Microsoft, MIT), Whisper base.en (MIT), WeSpeaker ECAPA (CC BY 4.0). All allow commercial use."""
import sys,json,re,subprocess,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ears import *
def clips(repo):
    """{line: (who, words, sound at 16 kHz)}"""
    repo=Path(repo);L={}
    if (repo/'voice/lines.json').exists():
        T=json.loads((repo/'voice/lines.json').read_text())
        for k,v in T.items():
            f=repo/f'voice/ready/{k}.flac'
            if f.exists():L[k]=(v[0],v[1],f,None)
    else:                                        # ask the game's own data files, so nothing has to be parsed twice
        js="const fs=require('fs'),vm=require('vm');const c={window:{},console,navigator:{},document:{}};c.window=c;c.PB={};vm.createContext(c);const R=process.argv[1];for(const f of ['data.js'])vm.runInContext(fs.readFileSync(R+'/'+f,'utf8'),c);process.stdout.write(JSON.stringify([c.PB.index,c.PB.lines,c.PB.packs||null]))"
        idx,lines,_=json.loads(subprocess.run(['node','-e',js,str(repo.resolve())],capture_output=True,text=True,check=True).stdout)
        for k,(i,o,l) in idx.items():
            if k.startswith('v_') and k[2:] in lines:L[k[2:]]=(*lines[k[2:]][:2],repo/f'audio/scene{i+1}.flac',(o,l))
    return L
def wav(f,cut):
    if not cut:return load(f,sr=16000,ch=1)
    with open(f,'rb') as h:h.seek(cut[0]);b=h.read(cut[1])
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar','16000','-'],input=b,capture_output=True,check=True).stdout,np.float32).copy()
_m={}
def natural(X):
    """1 (bad) to 5 (like a clean recording of a person)."""
    import torch,distillmos;torch.set_num_threads(4)
    if 'mos' not in _m:_m['mos']=distillmos.ConvTransformerSQAModel().eval()
    o=[]
    with torch.no_grad():
        for x in X:
            x=np.tile(x,int(np.ceil(16000/max(1,len(x))))) if len(x)<16000 else x;o.append(float(_m['mos'](torch.from_numpy(x[None,:16000*12]/max(1e-4,abs(x).max())*.7)).reshape(-1)[0]))
    return o
def fbank(x):
    n=1+(len(x)-400)//160;f=x[np.arange(n)[:,None]*160+np.arange(400)]*32768.;f=f-f.mean(1,keepdims=True);f=np.concatenate([f[:,:1]*.03,f[:,1:]-.97*f[:,:-1]],1)*(.54-.46*np.cos(2*np.pi*np.arange(400)/399))
    P=abs(np.fft.rfft(f,512))**2;mel=lambda h:1127*np.log(1+h/700);e=np.linspace(mel(20),mel(8000),82);b=mel(np.arange(257)*16000/512);W=np.maximum(0,np.minimum((b-e[:-2,None])/(e[1:-1]-e[:-2])[:,None],(e[2:,None]-b)/(e[2:]-e[1:-1])[:,None]));y=np.log(np.maximum(P@W.T,1.2e-7));return (y-y.mean(0)).astype(np.float32)
def who(X):
    """A voice as a point: the closer two are, the more alike the speakers."""
    import onnxruntime as ort
    if 'who' not in _m:_m['who']=ort.InferenceSession(str(need('ecapa.onnx')))
    s=_m['who'];o=[]
    for x in X:
        x=np.tile(x,int(np.ceil(24000/len(x)))) if len(x)<24000 else x;v=s.run(None,{s.get_inputs()[0].name:fbank(x)[None]})[0].reshape(-1);o.append(v/np.linalg.norm(v))
    return np.array(o)
NUM={'0':'zero','1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten','11':'eleven','12':'twelve'}
norm=lambda t:[NUM.get(w,w) for w in re.sub(r"[^a-z0-9 ]",'',re.sub(r"[-\u2014.,!?]",' ',t.lower().replace('’',"'"))).split()]
def wrong(a,b):
    """Share of the written words that were not heard."""
    a,b=norm(a),norm(b);d=np.arange(len(b)+1)
    for i,x in enumerate(a):
        p=d.copy();d[0]=i+1
        for j,y in enumerate(b):d[j+1]=min(p[j+1]+1,d[j]+1,p[j]+(x!=y))
    return min(1.,d[-1]/max(1,len(a)))
def whisper():
    d=MODELS/'whisper-base.en';d.mkdir(parents=True,exist_ok=True)
    for f in('config.json','tokenizer.json','vocabulary.txt','model.bin'):
        if not (d/f).exists():subprocess.run(['curl','-sfL','-o',str(d/(f+'.part')),'https://huggingface.co/Systran/faster-whisper-base.en/resolve/main/'+f],check=True);(d/(f+'.part')).rename(d/f)
    return d
def heard(X,words=4):
    from faster_whisper import WhisperModel
    if 'asr' not in _m:_m['asr']=WhisperModel(str(whisper()),device='cpu',compute_type='int8',cpu_threads=1,num_workers=words)
    def one(x):return ' '.join(s.text for s in _m['asr'].transcribe(x,beam_size=1,language='en',without_timestamps=True,condition_on_previous_text=False)[0])
    with ThreadPoolExecutor(words) as e:return list(e.map(one,X))
def alike(A,B):
    own=lambda V:(len(V)*float((V.mean(0)**2).sum())-1)/(len(V)-1)       # average likeness between two different lines
    return float((A.mean(0)@B.mean(0))/np.sqrt(max(.05,own(A))*max(.05,own(B))))
def check(L,most=0):
    K=list(L);rng=np.random.default_rng(1)
    if most and len(K)>most:K=[K[i] for i in sorted(rng.permutation(len(K))[:most])]
    with ThreadPoolExecutor(8) as e:X=list(e.map(lambda k:wav(*L[k][2:]),K))
    ok=[i for i,x in enumerate(X) if len(x)>4800];K=[K[i] for i in ok];X=[X[i] for i in ok]
    N=natural(X);H=heard(X);V=who(X);rows=[dict(line=k,who=L[k][0],text=L[k][1],secs=round(len(x)/16000,1),natural=round(n,2),missed=round(wrong(L[k][1],h),2),heard=h.strip()) for k,x,n,h in zip(K,X,N,H)]
    P={}
    for i,r in enumerate(rows):P.setdefault(r['who'],[]).append(i)
    # how alike two characters are, against how alike each is to itself from line to line: 1 is the same person
    n=[k for k,v in P.items() if len(v)>=4 and sum(rows[i]['secs'] for i in v)>8];S=[(a,b,alike(V[P[a]],V[P[b]])) for i,a in enumerate(n) for b in n[i+1:]];C={k:(c:=V[P[k]].mean(0))/np.linalg.norm(c) for k in n}
    own={k:float(np.mean([V[i]@C[k] for i in P[k]])) for k in n}
    return dict(lines=rows,people=[dict(who=k,lines=len(v),natural=round(float(np.median([rows[i]['natural'] for i in v])),2),missed=round(float(np.mean([rows[i]['missed'] for i in v])),2),steady=round(own.get(k,0),2)) for k,v in sorted(P.items(),key=lambda x:-len(x[1]))],alike=sorted([(a,b,round(s,2)) for a,b,s in S],key=lambda x:-x[2]))
SAME=.93
def fixes(r):
    o=[dict(weight=1,kind='voice',where=f'{a} and {b}',say='These two could be taken for the same person.') for a,b,s in r['alike'] if s>=SAME]
    return o+[dict(weight=.8,kind='voice',where=x['who'],say=f"\u201c{x['text'][:70]}\u201d "+(f"came through as \u201c{x['heard'][:70]}\u201d." if x['missed']>=.4 else f"sounds unnatural or rough ({x['natural']:.1f} of 5).")) for x in r['lines'] if (x['missed']>=.4 and len(norm(x['text']))>2) or x['natural']<2.8]
if __name__=='__main__':
    a=sys.argv[1:];only=set(Path(a[a.index('--only')+1]).read_text().split()) if '--only' in a else None;L=clips(a[0]);L={k:v for k,v in L.items() if not only or k in only};out=Path(a[a.index('--out')+1]) if '--out' in a else Path('voices.json')
    r=check(L,int(a[a.index('--most')+1]) if '--most' in a else 0);out.write_text(json.dumps(r));print(len(r['lines']),'lines')
    for p in r['people'][:14]:print(f"{p['who']:10}{p['lines']:4} lines  natural {p['natural']:.2f}  words missed {p['missed']:.0%}  steady {p['steady']}")
    print('most alike',r['alike'][:8]);print('least natural',[(x['line'],x['natural']) for x in sorted(r['lines'],key=lambda x:x['natural'])[:8]]);print('words lost',[(x['line'],x['text'][:40],x['heard'][:40]) for x in sorted(r['lines'],key=lambda x:-x['missed'])[:8]])
