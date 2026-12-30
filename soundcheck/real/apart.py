"""Do a game's rooms still sound different from each other, by reverb alone? Two engines side by side, in the same rooms at the same spots.
  python3 soundcheck/real/apart.py MAPS.json OUT NAME=ENGINE[:echoes-ep2] NAME=ENGINE[:...] [--spots 4] [--push 1]
Each spot is matched to the room it sounds most like, judged by the other spots of every room: told is how often that is its own.
  far     how far apart two rooms are, against how far apart two spots of one room are
  level   the late sound against the first sound (dB), driest and most echoing rooms, and what changed from the first engine to the last"""
import sys,os,json,subprocess,numpy as np
from concurrent.futures import ThreadPoolExecutor,ProcessPoolExecutor
H=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[H,os.path.dirname(H)];A=sys.argv[:];sys.argv=['x','a','b','c'];import reverb as Q,flutter as Fl;from steady import steady
opt=lambda n,d:type(d)(A[A.index('--'+n)+1]) if '--'+n in A else d
SP=[(.3,.35,.65,.6),(.6,.25,.4,.45),(.5,.5,.55,.6),(.2,.2,.3,.3),(.8,.7,.7,.75),(.35,.8,.6,.55)][:opt('spots',4)]
def one(f):
    x=Q.read(f)[:144000];m=Q.marks(x);b=Fl.click(x);e=[10*np.log10((Q.band(x[:,:1],q)**2).sum()+1e-20) for q in Q.F]
    return dict(T=[float(v) for v in m['T']],e=e,heavy=float(m.get('heavy',np.nan)),comb=[float(v) for v in b[:2]] if b else [0,0])
def feat(r):return np.nan_to_num(np.r_[np.log2(np.array(r['T'][:7])+.05)*3,np.array(r['e'][:7])-r['e'][3],r['heavy']])
def main():
    M=json.load(open(A[1]));out=A[2];E=[a.split('=',1) for a in A[3:] if '=' in a];R={}
    for m in M.values():
        for r in m['rooms'].values():
            if None in (r.get('x') or [None])+(r.get('z') or [None]):continue
            n=r.get('echo') or json.dumps([r['x'],r['z'],r.get('wall'),r.get('secs')]);w,l=r['x'][1]-r['x'][0],r['z'][1]-r['z'][0]
            if min(w,l)>=1.2 and not r.get('open') and not r.get('tank') and n not in R:R[n]={k:v for k,v in r.items() if k!='test'}
    N=list(R);res={}
    for name,e in E:
        root,_,echo=e.partition(':');o=f'{out}/{name}';os.makedirs(o,exist_ok=True);P={}
        for i,n in enumerate(N):
            r=dict(R[n]);X,Z=r['x'],r['z'];w,l=X[1]-X[0],Z[1]-Z[0]
            if not echo:r.pop('echo',None)
            for s,(a,b,c,d) in enumerate(SP):P[f'{i}~{s}']=dict(world=dict(rooms=dict(a=r)),**{'from':dict(x=X[0]+w*a,z=Z[0]+l*b,y=1.5)},ear=dict(x=X[0]+w*c,z=Z[0]+l*b+min(l*abs(b-d),6)*np.sign(d-b),h=s),push=opt('push',1),secs=3)
        ir=steady(root,o);s=open(ir).read();a="w=await PBWorld.create(c,{push:o.push??1});";assert a in s
        s=s.replace(a,a+(f"if(!window.ECH)window.ECH=PBWorld.echoes('/pb3d/{echo}');await window.ECH;" if echo else '')+"if(w.prepare)await w.prepare(o.world);");open(ir,'w').write(s);K=list(P);J=[]
        for q in range(4):json.dump({k:P[k] for k in K[q::4]},open(f'{o}/p{q}.json','w'));J.append(subprocess.Popen(['node',ir,f'{o}/p{q}.json',o],env={**os.environ,'ROOT':root},stdout=subprocess.DEVNULL))
        assert not any(p.wait() for p in J)
        res[name]=dict(zip(K,ProcessPoolExecutor(4).map(one,[f'{o}/{k}.wav' for k in K])))
        F=np.array([[feat(res[name][f'{i}~{s}']) for s in range(len(SP))] for i in range(len(N))]);S=len(SP);ok=[];own=[];oth=[]
        for s in range(S):
            C=F[:,[q for q in range(S) if q!=s]].mean(1);D=np.sqrt(((F[:,s][:,None]-C[None])**2).mean(2));ok.append((D.argmin(1)==np.arange(len(N))).mean());own.append(np.median(np.diag(D)));oth.append(np.median(D[~np.eye(len(N),dtype=bool)]))
        hv=np.nanmean(np.array([[res[name][f'{i}~{s}']['heavy'] for s in range(S)] for i in range(len(N))]),1);res[name+'_h']=hv;q=max((r['comb'][1],round(r['comb'][0],1),N[int(k.split('~')[0])]) for k,r in res[name].items());c=[(round(r['comb'][1],2),round(r['comb'][0],1),N[int(k.split('~')[0])][:24]) for k,r in res[name].items() if r['comb'][1]>.07]
        print(f"{name:8s}{len(N)} rooms  told {np.mean(ok)*100:.0f}%  far {np.mean(oth)/np.mean(own):.2f} ({np.mean(own):.2f}, {np.mean(oth):.2f})  level 10th {np.nanpercentile(hv,10):+.1f} middle {np.nanmedian(hv):+.1f} 90th {np.nanpercentile(hv,90):+.1f}  spots with an even repeat {len(c)} {c[:4]}",flush=True)
    if len(E)>1:
        d=res[E[-1][0]+'_h']-res[E[0][0]+'_h'];T=lambda n,i:np.nanmedian([res[n][f'{i}~{s}']['T'][3] for s in range(len(SP))]);o=np.argsort(d)
        for i in [*o[:10],*o[-10:]]:print(f"  {N[i][:40]:40s} level {res[E[0][0]+'_h'][i]:+6.1f} > {res[E[-1][0]+'_h'][i]:+6.1f}   rings {T(E[0][0],i):.2f} > {T(E[-1][0],i):.2f} s")
main()
