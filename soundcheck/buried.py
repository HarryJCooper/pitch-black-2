"""Every stretch of speech that is hard to hear in a recording of episode 2, with what plays over it.
  python3 soundcheck/buried.py RECORDING_FOLDER REPO [--under .42]
A folder from record-main.sh (N.pcm, N.log, log-N.jsonl). How clear: 0 nothing, 1 all of it; under .42 counts as buried.
"Under it" is measured: which band the background is strongest in, and how the voice stands against it. The names come from the game's own
sound log: sounds playing at that time, the loudest file level x gain / distance first, so walls and doors are not in it."""
import sys,json,re,math
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
from spaces import *
import talk
A=sys.argv[1:];U=.42
if '--under' in A:i=A.index('--under');U=float(A[i+1]);del A[i:i+2]
D=Path(A[0]);W=Path(A[1]);mm=lambda s:f'{int(s//60)}:{s%60:04.1f}';lev={}
FILES={f.stem:f for d in('audio','pass8/sounds') for f in (W/d).rglob('*') if f.suffix in('.mp3','.m4a','.ogg','.wav','.opus','.flac','.webm')}
def level(k):
    if k not in lev:
        import subprocess
        f=FILES.get(k)
        try:x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',str(f),'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,'<f4') if f else [];lev[k]=float(np.sqrt(np.mean(np.square(x)))) if len(x) else .05
        except Exception:lev[k]=.05
    return lev[k]
def captions(k):
    o=[];p=None
    for l in open(D/f'{k}.log'):
        try:j=json.loads(l)
        except Exception:continue
        if not isinstance(j,dict):continue
        c=j.get('caption')
        if c!=p:
            if o and o[-1][1] is None:o[-1][1]=j['t']
            if c and '·' not in c and not c.startswith('Loading'):o.append([j['t'],None,c])
            p=c
    return o
def where(k):                                              # the log's places are on the chapter's map; this gives how far each is from the player
    S=[(j['t'],j['me']['x'],j['me']['z']) for l in open(D/f'{k}.log') if l[0]=='{' for j in [json.loads(l)] if j.get('me')]
    def far(r,t):
        if r[2]==0 and abs(r[3])<=2 or not S:return math.hypot(r[2],r[3])   # sounds of your own are logged as they sit round you
        s=min(S,key=lambda s:abs(s[0]-t));return math.hypot(r[2]-s[1],r[3]-s[2])
    return far
BAND=[('rumble under 250 Hz',0,250),('250 to 1,000 Hz',250,1000),('1,000 to 3,000 Hz',1000,3000),('over 3,000 Hz',3000,20000)]
n=0;tot=0
for p in find(str(D)):
    talk.pacing(look(p.hear()));k=re.search(r'(\d+)\.pcm',str(p.file));k=k.group(1) if k else '?';b=p.b;tot+=len(p.words);H=[w for w in p.words if w[2]<U]
    if not H:continue
    R=[r for r in map(json.loads,open(D/f'log-{k}.jsonl')) if r[1]!='MODE'];Y=where(k);C=captions(k);off=getattr(p,'offset',0) or talk.align(p,[r[0] for r in R if not r[7]][:400])
    print(f'\n{p.name} (chapter {k})')
    for a,z,q in H:
        n+=1;f=np.arange(int(a*FPS),min(b.n,int(z*FPS)));near=np.arange(max(0,f[0]-200),min(b.n,f[-1]+200));near=near[~p.on[near]];S=b.m[f].mean(0);N=np.percentile(b.m[near],60,axis=0) if len(near)>25 else np.percentile(b.m[f],6,axis=0)
        L=[]
        for t,u,v in BAND[1:]:
            s=(MID>=u)&(MID<v);L.append(f'{10*math.log10(max(S[s].sum()-N[s].sum(),1e-9)/max(N[s].sum(),1e-9)):+.0f}')
        V=[r for r in R if re.match(r'v_|nv_|say',r[1]) and r[0]+off<z and r[0]+off+r[6]>a];P={}
        for r in R:
            if r in V or r[1].startswith('v_'):continue
            end=1e9 if r[7] else r[0]+r[6]
            if r[0]+off<z and end+off>a:
                d=0 if r[5]=='bed' else Y(r,max(a-off,r[0]));g=level(r[1])*r[4]/max(1,d);P[r[1]]=max(P.get(r[1],(0,))[0],g),r[7],d
        c=[x[2] for x in C if x[0]<z+.5 and (x[1] or x[0]+6)>a-.5]
        print(f"  {mm(a)} to {mm(z)}  clear {q:.2f}  voice against the rest, dB, at 250-1,000 / 1,000-3,000 / over 3,000 Hz: {' / '.join(L)}")
        if c:print('     words: '+' | '.join(dict.fromkeys(c))[:260])
        if V:print('     voice files: '+', '.join(f"{r[1]} ({Y(r,r[0]):.0f} m, gain {r[4]:.2f})" for r in V[:5]))
        print('     playing: '+', '.join(f"{x} ({'loop, ' if v[1] else ''}{v[2]:.0f} m)" for x,v in sorted(P.items(),key=lambda x:-x[1][0])[:6]))
print(f'\n{n} of {tot} stretches under {U}')
