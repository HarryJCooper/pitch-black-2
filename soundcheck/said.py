"""Can the words be made out in the finished recording? A speech recogniser listens to every line where it was played, in the full mix.
The clock of a recording can be a few seconds out, so it listens from 3 seconds before to 4 after.
  python3 soundcheck/said.py RECORDING_FOLDER [--only 13,9] [--jobs N]      episode 2 (N.pcm with N.log) or Hush (N.wav with N.json)
A recogniser is worse than a person at picking a voice out of noise, and shouts and one-word lines beat it, so read this as "listen to this one", worst first."""
import sys,json,re,argparse
from pathlib import Path
import numpy as np,soundfile as sf
from scipy.signal import resample_poly
sys.path.insert(0,str(Path(__file__).resolve().parent))
import voices
a=argparse.ArgumentParser();a.add_argument('dir');a.add_argument('--only');a.add_argument('--jobs',type=int,default=2);a=a.parse_args();D=Path(a.dir)
def lines(k):
    o=[]
    if (D/f'{k}.log').exists():
        p=None
        for l in open(D/f'{k}.log'):
            if l[0]!='{':continue
            try:j=json.loads(l)
            except Exception:continue
            c=j.get('caption')
            if c!=p:
                if o and o[-1][1] is None:o[-1][1]=j['t']
                if c and '·' not in c and not c.startswith('Loading'):o.append([j['t'],None,c.split(' ',1)[-1],c.split(' ',1)[0]])
                p=c
    else:
        J=json.load(open(D/f'{k}.json'));S=[x['dur'] for x in J if x.get('e')=='say']
        for x in J:
            if 'cap' in x:w,c=str(x['cap']).split(': ',1);d=next((y['dur'] for y in J if y.get('e')=='say' and abs(y['t']-x['t'])<.05),4);o.append([x['t'],x['t']+d,c,w])
    return o
norm=lambda s:re.sub(r"[^a-z0-9' ]",' ',s.lower()).split()
def share(want,got):                                      # share of the words of the line, in order, that were heard
    w,g=norm(want),norm(got);T=np.zeros((len(w)+1,len(g)+1),int)
    for i,x in enumerate(w):
        for j,y in enumerate(g):T[i+1,j+1]=T[i,j]+1 if x==y else max(T[i,j+1],T[i+1,j])
    return T[-1,-1]/max(1,len(w))
X=[];M=[]
for f in sorted([*D.glob('*.pcm'),*D.glob('*.wav')],key=lambda f:int(f.stem) if f.stem.isdigit() else 999):
    k=f.stem
    if not k.isdigit() or a.only and k not in a.only.split(',') or f.stat().st_size<1e6:continue
    x=np.fromfile(f,np.int16).reshape(-1,2)/32768 if f.suffix=='.pcm' else sf.read(f)[0];L=lines(k);n=len(x)/48000
    for t,e,c,w in L:
        e=e or t+6
        if t<n-.5:X.append(resample_poly(x[int(max(0,t-3)*48000):int((e+4)*48000)].mean(1),1,3).astype(np.float32));M.append((int(k),t,w,c))
for q,(m,h) in enumerate(zip(M,voices.heard(X,a.jobs))):M[q]=(share(m[3],h),*m,h.strip())
again=[q for q,m in enumerate(M) if m[0]<.6]                # a second listen, 10 seconds either side, before calling anything lost
def cut(k,t):
    f=D/f'{k}.pcm';r=lambda:np.fromfile(f,np.int16,count=int(24*48000)*2,offset=int(max(0,t-10)*48000)*4).reshape(-1,2)/32768
    y=r() if f.exists() else sf.read(D/f'{k}.wav',start=int(max(0,t-10)*48000),frames=24*48000)[0];return resample_poly(y.mean(1),1,3).astype(np.float32)
for q,h in zip(again,voices.heard([cut(*M[q][1:3]) for q in again],a.jobs)):
    v=share(M[q][4],h)
    if v>M[q][0]:M[q]=(v,*M[q][1:5],h.strip())
# a third, with nothing but the line itself: a nearer voice just after it can make the recogniser drop the whole line, though a person would hear both
again=[q for q,m in enumerate(M) if m[0]<.6 and (D/f'{m[1]}.pcm').exists()]
def alone(k,t,c):
    n=max(1.6,.42*len(c.split())+.8);f=D/f'log-{k}.jsonl';T=[r[0] for r in map(json.loads,open(f)) if str(r[1]).startswith('v_') and abs(r[0]-t)<9] if f.exists() else [t]
    return [resample_poly((np.fromfile(D/f'{k}.pcm',np.int16,count=int(n*48000)*2,offset=int(max(0,q-.3)*48000)*4).reshape(-1,2)/32768).mean(1),1,3).astype(np.float32) for q in T or [t]]
Y=[(q,x) for q in again for x in alone(M[q][1],M[q][2],M[q][4])]
for (q,_),h in zip(Y,voices.heard([x for _,x in Y],a.jobs)):
    v=share(M[q][4],h)
    if v>M[q][0]:M[q]=(v,*M[q][1:5],h.strip())
M.sort(key=lambda m:m[0]);low=[m for m in M if m[0]<.6]
print(len(M),'lines,',len(low),'where under 6 words in 10 came through')
for s,k,t,w,c,h in low:print(f'{s:4.0%}  part {k} {int(t)//60}:{int(t)%60:02}  {w}: {c}  | heard: {h[:90]}')
json.dump(M,open(D/'said.json','w'))
