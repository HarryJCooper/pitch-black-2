"""Which steady background sounds does each place have to itself? Reads the logs in a record-main.sh folder.
   python3 soundcheck/loops.py OUT        A place whose loops all play elsewhere too has nothing in the background to know it by."""
import json,sys
from collections import defaultdict
from pathlib import Path
def read(src):
    src=Path(src);info=json.loads((src/'log-names.jsonl').read_text().splitlines()[0]);where=defaultdict(dict)
    for k in info['order']:
        f=src/f'log-{k}.jsonl'
        here=False
        for l in f.read_text().splitlines() if f.exists() else []:
            r=json.loads(l)
            if r[1]=='MODE':
                if here and r[3]!=k:break                # the recording runs on into the next place
                here=here or r[3]==k
            if r[1]!='MODE' and not r[1].startswith('v_') and r[7]:where[r[1]][k]=max(where[r[1]].get(k,0),r[4])
    return info,where
if __name__=='__main__':
    info,where=read(sys.argv[1])
    for k in info['order']:
        L=sorted(((g[k],s,len(g)) for s,g in where.items() if k in g),reverse=True);own=[f'{s} ({g:.2f})' for g,s,n in L if n==1]
        if L:print(f"{info['names'][k]}\n   only here: {', '.join(own) or 'nothing'}\n   shared:    {', '.join(f'{s} ({g:.2f}, {n} places)' for g,s,n in L if n>1) or 'nothing'}")
