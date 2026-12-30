"""A room's traced echo against the one the engine makes up for the same room, room by room.
  python3 soundcheck/real/traced.py ENGINE MAPS.json OUT [echoes-ep2] ["Room one/Room two"]      ENGINE holds realism/ and pb3d/
  MAPS.json is from maps.cjs; PLAYED=log-maps.jsonl there adds every place a recording went through. SPOTS=8 tries more spots.
  Says which rooms ring for another time, change colour, level or roughness, or repeat evenly, and whether reverb alone tells rooms apart."""
import sys,json,os,subprocess,numpy as np,time
H=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[H,os.path.dirname(H)]
a=sys.argv;root,maps,out=a[1:4];base=a[4] if len(a)>4 else 'echoes-ep2';sys.argv=['x','a','b','c']
SP=[(.3,.35,.65,.6),(.6,.25,.4,.45),(.5,.5,.55,.6),(.2,.2,.3,.3),(.8,.7,.7,.75),(.35,.8,.6,.55),(.5,.15,.5,.4),(.7,.4,.25,.5)][:int(os.environ.get('SPOTS',2))]
ONLY=set(a[5].split('/')) if len(a)>5 else None
import reverb as Q,flutter as Fl
I=json.load(open(f'{root}/pb3d/{base}.json'))['rooms'];M=json.load(open(maps));P={};seen=set();miss=set();tot=0
for t,m in M.items():
    if 'line 252' in t or 'line 253' in t:continue
    m={k:v for k,v in m.items() if k!='test'}
    for n,r in m['rooms'].items():
        e=r.get('echo');tot+=1
        if e not in I:miss.add(str(e));continue
        if e in seen or (ONLY and e not in ONLY):continue
        X=r['x'];Z=r['z'];w=X[1]-X[0];l=Z[1]-Z[0]
        if min(w,l)<1.2:continue
        seen.add(e);q={k:v for k,v in r.items() if k!='test'}
        for i,(a,b,c,d) in enumerate(SP):
            dz=min(l*abs(b-d),6)*np.sign(d-b)
            for tr in(0,1):
                z=dict(q)
                if not tr:z.pop('echo')
                P[f'{len(seen)}~{i}~{tr}']=dict(name=e,world=dict(rooms=dict(a=z)),**{'from':dict(x=X[0]+w*a,z=Z[0]+l*b,y=1.5)},ear=dict(x=X[0]+w*c,z=Z[0]+l*b+dz,h=i),push=1,secs=3)
print(tot,'rooms in maps;',len(seen),'traced ones tried; no traced echo for',len(miss),':',sorted(miss)[:14],flush=True)
from steady import steady
os.makedirs(out,exist_ok=True);ir=steady(root,out);s=open(ir).read();A="w=await PBWorld.create(c,{push:o.push??1});";assert A in s
s=s.replace(A,A+f"if(!window.ECH)window.ECH=PBWorld.echoes('/pb3d/{base}');await window.ECH;if(w.prepare)await w.prepare(o.world);");open(ir,'w').write(s)
K=list(P);J=[];t0=time.time()
for q in range(4):json.dump({k:P[k] for k in K[q::4]},open(f'{out}/p{q}.json','w'));J.append(subprocess.Popen(['node',ir,f'{out}/p{q}.json',out],env={**os.environ,'ROOT':root},stdout=open(f'{out}/log{q}','w'),stderr=subprocess.STDOUT))
print('codes',[p.wait() for p in J],round(time.time()-t0),'s',flush=True)
from concurrent.futures import ProcessPoolExecutor
def one(k):
    f=f'{out}/{k}.wav'
    if not os.path.exists(f):return None
    x=Q.read(f)[:144000];m=Q.marks(x);b=Fl.click(x);e=[10*np.log10((Q.band(x[:,:1],f)**2).sum()+1e-20) for f in Q.F];return dict(T=[float(v) for v in m['T']],e=e,heavy=float(m.get('heavy',np.nan)),spiky=float(m.get('spiky',np.nan)),comb=[float(v) for v in b] if b else [0,0,0],pk=float(abs(x).max()))
rows=dict(zip(K,ProcessPoolExecutor(4).map(one,K)));json.dump(dict(rows=rows,names={k:P[k]['name'] for k in K}),open(out+'/rows.json','w'));print('done',round(time.time()-t0),'s, missing',sum(v is None for v in rows.values()))

R=rows;N={k:P[k]['name'] for k in K};W=range(len(SP));ids=sorted({k.split('~')[0] for k in R},key=int);F=[];Y=[]
for i in ids:
    A=[R[f'{i}~{s}~0'] for s in W];B=[R[f'{i}~{s}~1'] for s in W]
    T=lambda S:np.array([np.nanmedian([r['T'][j] for r in S]) for j in(1,3,5)])
    E=np.mean([np.array(b['e'])-np.array(a['e']) for a,b in zip(A,B)],0);h=np.mean([b['heavy']-a['heavy'] for a,b in zip(A,B)]);c=lambda S:max((r['comb'] for r in S),key=lambda v:v[1]);a,b=T(A),T(B)
    r=[i,N[f'{i}~0~0'][:36],a.round(2).tolist(),b.round(2).tolist(),*[round(float(v),1) for v in(E[5]-E[3],E[6]-E[3],E[0]-E[3],E[3],h)],*[round(float(np.mean([q['spiky'] for q in S])),2) for S in(A,B)],[round(v,2) for v in c(A)[:2]],[round(v,2) for v in c(B)[:2]]]
    Y.append(r);bad=[]
    if max(abs(np.log2(b/a)))>.7:bad.append('ring')
    if abs(r[4])>2.5 or abs(r[5])>3:bad.append('treble')
    if abs(r[6])>3:bad.append('bass')
    if abs(r[7])>2 or abs(h)>2.5:bad.append('level')
    if r[10]-r[9]>.6:bad.append('spiky')
    if r[12][1]>max(.07,r[11][1]+.03):bad.append('repeat')
    if bad:F.append((bad,r))
print(len(Y),'rooms,',len(F),'flagged. name, T60 .25/1/4k computed, traced, 4k 8k 125 (rel 1k), level, heavy, spiky c t, comb c t')
for f in F:print(*f)
q=lambda i:np.array([r[i] for r in Y],float);print('medians 4k 8k 125 level heavy',[round(float(np.nanmedian(q(i))),1) for i in(4,5,6,7,8)],'spiky',np.nanmedian(q(9)),np.nanmedian(q(10)))
def feat(r):return np.r_[np.log2(np.array(r['T'][:7])+.05)*3,np.array(r['e'][:7])-r['e'][3],r['heavy']]
for tr in(0,1):
    a,b=[np.nan_to_num(np.array([feat(R[f'{i}~{s}~{tr}']) for i in ids])) for s in(0,1)];d=lambda u,v:np.sqrt(((u[:,None]-v[None])**2).mean(2));X=d(a,b);same=np.diag(X);o=X[~np.eye(len(X),dtype=bool)]
    print(('computed','traced')[tr],'same room, two spots',round(float(np.median(same)),2),'different rooms',round(float(np.median(o)),2),'nearest is itself',round(float((X.argmin(1)==np.arange(len(X))).mean()),2))
