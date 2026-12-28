"""Where the talking is, line by line, from the logs record-main.sh leaves behind. Says which lines to move or cut.
   python3 soundcheck/script-pace.py REPO OUT [chapter]"""
import json,re,subprocess,sys,tempfile
from pathlib import Path
R=Path(sys.argv[1]);O=Path(sys.argv[2]);only=sys.argv[3:]
s=(R/'data.js').read_text();idx=json.loads(re.findall(r'PB.index = (\{.*?\});',s,re.S)[-1]);C=O/'lengths.json';long=json.loads(C.read_text()) if C.exists() else {}
def secs(n):
    if n not in long:
        i,o,l=idx[n]
        with open(R/f'audio/scene{i+1}.flac','rb') as f:f.seek(o);b=f.read(l)
        h=b.find(b'fLaC')+8;x=int.from_bytes(b[h+10:h+18],'big');long[n]=round((x&((1<<36)-1))/(x>>44),2)
    return long[n]
names=json.loads(next((O/f for f in('log-names.jsonl','site/log-names.jsonl') if (O/f).exists())).read_text().splitlines()[0])
rows=[]
for c in names['order']:
    f=next((O/p for p in(f'log-{c}.jsonl',f'site/log-{c}.jsonl') if (O/p).exists()),None)
    if not f or (only and str(c) not in only):continue
    E=[json.loads(l) for l in f.read_text().splitlines() if l.startswith('[')];T=[];seen={}
    for e in E:
        k=str(e[1])
        if k[:2]=='v_' and k in idx and e[0]-seen.get(k,-9)>1:seen[k]=e[0];T.append([e[0],e[0]+secs(k),k[2:]])
    if not T:continue
    end=max(e[0] for e in E);runs=[]
    for a,z,k in T:
        if runs and a-runs[-1][1]<1.5:runs[-1][1]=max(z,runs[-1][1]);runs[-1][2].append(k)
        else:runs.append([a,z,[k]])
    talk=0;at=0
    for a,z,_ in T:talk+=max(0,z-max(a,at));at=max(at,z)
    L=max(runs,key=lambda r:r[1]-r[0]);gaps=[b[0]-a[1] for a,b in zip(runs,runs[1:])]+[end-runs[-1][1]]
    rows.append((c,end,talk));print(f"{c:3} {names['names'][c][:26]:27}{end:5.0f} s, talking {100*talk/end:3.0f}%, {len(T):3} lines, longest talk {L[1]-L[0]:4.0f} s at {L[0]:4.0f}, longest play {max(gaps):4.0f} s")
    if only:
        for a,z,k in runs:print(f'   {a:6.1f} {z-a:5.1f} s  '+' '.join(k))
C.write_text(json.dumps(long));t=sum(r[1] for r in rows);print(f'all: {t/60:.0f} min, talking {100*sum(r[2] for r in rows)/max(t,1):.0f}%')
