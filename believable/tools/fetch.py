import json,re,random,os,sys,concurrent.futures as cf,urllib.request,time
from kinds import K,SYN
C=json.load(open('meta/fsd.json'));random.seed(1)
def text(v):return (v['title']+' '+' '.join(v['tags'])+' '+re.sub('<.*?>','',v['description'])).lower()
P={}
for k,(L,rx,_) in K.items():
    c=[]
    for i,v in C.items():
        if 'by-nc' in v['license'] or 'sampling' in v['license'] or not set(L)&set(v['labels'].split(',')):continue
        s=(v['title']+' '+' '.join(v['tags'])).lower()
        if rx and not re.search(rx,s):continue
        syn=bool(re.search(SYN,s));c.append((syn,'zero' not in v['license'],random.random(),i))
    c.sort();n=400 if k=='bell' else 70
    real=[x for x in c if not x[0]][:n];syn=[x for x in c if x[0]][:25]
    P[k]=dict(real=[x[3] for x in real],syn=[x[3] for x in syn]);print(k,len(c),'real',len(real),'cc0',sum(not x[1] for x in real),'synth-tagged',len(syn))
json.dump(P,open('meta/pick.json','w'))
ids=sorted({i for q in P.values() for z in q.values() for i in z});print(len(ids))
if '--go' in sys.argv:
    def get(i):
        f=f'real/{i}.wav'
        if os.path.exists(f):return 1
        u=f"https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{C[i]['split']}/{i}.wav"
        for t in range(6):
            try:
                b=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'python'}),timeout=40).read();open(f+'.t','wb').write(b);os.rename(f+'.t',f);return 1
            except Exception as e:err=e;time.sleep(3*(t+1) if '429' not in str(e) else 25)
        return 0
    with cf.ThreadPoolExecutor(12) as p:r=list(p.map(get,ids))
    print('got',sum(r),'of',len(r))
