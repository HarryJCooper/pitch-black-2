"""Is sound from next door spread over time as it is in real buildings?   python realism/timing.py DIR...
Each DIR is what doors.py was given as --out. Says how far the first 50 ms stand above what comes after them, past the doorway, in the recordings and in each engine. How loud an engine is makes no difference."""
import json,os,sys,numpy as np
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);from doors import heard
D=json.load(open(H+'/doors.json'))
def split(L):f=L[...,1];a=L[...,2];return f-10*np.log10(np.maximum(1e-6,10**(a/10)-10**(f/10)))
al={e:[] for e in sys.argv[1:]}
for k,w in D['walks'].items():
    if k.endswith('sight'):continue  # set aside, not to be tuned on
    m=np.array(w['levels']);z=np.array(w['z']);far=(z if ' one' in k else -z)>.7;r=split(m)[far];row=k.ljust(18)+'real '+' '.join('%5.1f'%v for v in r.mean(0))
    for e in sys.argv[1:]:
        s=split(np.array([heard(f'{e}/doors/{k} {i}.wav') for i in range(len(z))]))[far];al[e].append(s-r);row+=' | '+' '.join('%5.1f'%v for v in s.mean(0))
    print(row)
for e in al:d=np.concatenate(al[e]);print(e.split('/')[-1],'less real',d.mean(0).round(1),'typical miss',abs(d).mean(0).round(1),'all',abs(d).mean().round(2))
