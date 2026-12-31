import json,sys,os
b=sys.argv[1];R=[json.loads(l) for l in open(b+'.jsonl')];end=os.path.getsize(b+'.pcm')/384000
# whole stages, split where the match label goes away after progress; and arena-only (first to last rally)
S=[];A={}
for r in R:
    if r[1]!='M':continue
    k=(r[4],r[5])
    lab=r[3].split('.')[0]
    if r[2]=='ball' or 'You are the ball' in r[3]:lab='The vent'
    if 'brick' in r[3]:lab='The wall'
    if lab and lab not in A:A[lab]=[r[0],r[0]]
    if lab:A[lab][1]=r[0]
for l,(a,z) in A.items():print(l,a,z)
json.dump([dict(name=l,start=a,end=z) for l,(a,z) in A.items() if z-a>8],open(b+'.arenas.json','w'))
