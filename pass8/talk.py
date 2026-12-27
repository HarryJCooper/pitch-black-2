"""The longest unbroken stretches of talk, with what is said and what else is heard.  talk.py <folder> <min seconds> [chapters]"""
import json,sys,re,pathlib
W=pathlib.Path(sys.argv[1]);m=float(sys.argv[2]);import subprocess
T=json.loads(subprocess.check_output(['node','-e',"const PB={};require('vm').runInNewContext(require('fs').readFileSync('data.js','utf8'),{PB,window:{PB},Object});console.log(JSON.stringify(PB.lines))"],cwd=pathlib.Path(__file__).parent.parent))
for f in sorted(W.glob('log-*.jsonl')):
    c=f.stem[4:]
    if sys.argv[3:] and c not in sys.argv[3:]:continue
    R=[json.loads(l) for l in f.read_text().splitlines()];v=sorted([r for r in R if str(r[1]).startswith('v_') and r[8]!='ambient'],key=lambda r:r[0]);run=[]
    def out():
        if run and run[-1][0]+run[-1][6]-run[0][0]>=m:
            print(f'== chapter {c}: {run[0][0]:.0f} to {run[-1][0]+run[-1][6]:.0f}s')
            for i,r in enumerate(run):
                e=r[0]+r[6];gap=run[i+1][0]-e if i+1<len(run) else 0;o=[q[1] for q in R if r[0]<=q[0]<e+max(gap,0) and q[1]!='MODE' and not q[1].startswith('v_')]
                w=T.get(r[1][2:],('?','?'));print(f'  {r[1][2:]:22}{r[6]:5.1f}s gap {gap:.2f} {w[0]}: {w[1][:150]} | {o[:4]}')
    e=0
    for r in v:
        if r[0]-e>1.2:out();run=[]
        run.append(r);e=max(e,r[0]+r[6])
    out()
