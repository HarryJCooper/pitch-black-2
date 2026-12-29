"""Does what you hear jump as you walk past doors, corners and pillars?   python3 real/moving.py ENGINE_ROOT OUT [more ENGINE_ROOTs]
Walks through the engine's own test places while something hisses steadily, and listens to the finished sound: how much louder or quieter
it gets from one twentieth of a second to the next. The walks are the same for every engine given."""
import sys,os,json,subprocess,numpy as np
from scipy.signal import butter,sosfilt
ROOT,OUT=[os.path.abspath(a) for a in sys.argv[1:3]];ROOTS=[ROOT]+[os.path.abspath(a) for a in sys.argv[3:]];SR=48000;SECS=16;N=4;H=os.path.dirname(os.path.abspath(__file__));os.makedirs(OUT,exist_ok=True)
GEN=r'''const vm=require('vm'),fs=require('fs'),[,,root,out,secs,N]=process.argv;vm.runInThisContext(fs.readFileSync(root+'/pb3d/world.js','utf8').split('const PBWorld=')[0]);
let seed=11;const rnd=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296,J={};
JSON.parse(fs.readFileSync(root+'/tests/places.json')).forEach((w,k)=>{const s=new PBSpace.Space(w,1),spot=()=>{for(;;){const r=s.rooms[Math.floor(rnd()*s.rooms.length)],p={x:r.x[0]+.4+rnd()*(r.x[1]-r.x[0]-.8),z:r.z[0]+.4+rnd()*(r.z[1]-r.z[0]-.8)};if(s.clear(p.x,p.z))return p}};
 for(let n=0;n<+N;n++){let q=spot(),p,t=0;do{p=spot()}while(Math.hypot(p.x-q.x,p.z-q.z)>14&&t++<200);let g=rnd()*6.28;const ears=[];
  for(let i=0;i<=secs*20;i++){for(let j=0;j<60;j++){const e={x:p.x+Math.sin(g)*.065,z:p.z+Math.cos(g)*.065};if(s.clear(e.x,e.z)){p=e;break}g=rnd()*6.28}ears.push({x:p.x,z:p.z,h:0})}
  J[k+'_'+n]={path:{step:.05,ears,talkers:[[{x:q.x,z:q.z,y:0}]]},dry:['hiss.f32'],secs:+secs,push:1,world:w}}});fs.writeFileSync(out,JSON.stringify(J))'''
open(OUT+'/gen.cjs','w').write(GEN);subprocess.run(['node',OUT+'/gen.cjs',ROOT,OUT+'/jobs.json',str(SECS),str(N)],check=True)
rng=np.random.default_rng(3);h=np.fft.rfft(rng.standard_normal(SECS*SR));h/=np.maximum(1,np.arange(len(h))/800)**.5;x=np.fft.irfft(h);(x/abs(x).max()*.5).astype('<f4').tofile(OUT+'/hiss.f32')
A=json.load(open(OUT+'/jobs.json'));PARTS=4
for q in range(PARTS):json.dump({k:A[k] for k in list(A)[q::PARTS]},open(f'{OUT}/jobs{q}.json','w'))
for i,r in enumerate(ROOTS):
    P=[subprocess.Popen(['node',H+'/walk.cjs',r,f'{OUT}/jobs{q}.json',f'{OUT}/{i}'],stdout=subprocess.DEVNULL) for q in range(PARTS)]
    if any([p.wait() for p in P]):sys.exit('a render failed')
S=[butter(3,b,'band',fs=SR,output='sos') for b in((250,1000),(1000,6000))];w=SR//20
D=[(b[0],np.convolve(sosfilt(s,np.fromfile(OUT+'/hiss.f32','<f4'))**2,np.ones(w)/w,'valid')[::w]) for s,b in zip(S,((250,),(1000,)))]
for i,r in enumerate(ROOTS):
    J=[[],[]];W=[]
    for k in json.load(open(OUT+'/jobs.json')):
        y=np.fromfile(f'{OUT}/{i}/{k}.f32','<f4').reshape(-1,2).astype(float)
        for j,s in enumerate(S):
            e=(sosfilt(s,y,axis=0)**2).sum(1);e=e[:len(e)//w*w].reshape(-1,w).mean(1);n=min(len(e),len(D[j][1]));L=10*np.log10(e[:n]+1e-12)-10*np.log10(D[j][1][:n]+1e-12);d=abs(np.diff(L))[10:-4];ok=np.maximum(L[1:],L[:-1])[10:-4]>np.percentile(L,95)-35;J[j]+=list(d[ok])
            for q in np.flatnonzero((d>6)&ok):W.append((round(float(d[q]),1),k,round((q+10)*.05,2),'low' if j==0 else 'high'))
    v=subprocess.run(['git','-C',r,'log','-1','--format=%h'],capture_output=True,text=True).stdout.strip()
    print(v,f'{len(J[0])/20/60:.0f} minutes walked;',';  '.join(f'{t}: per minute over 3 dB {np.mean(np.array(a)>3)*1200:.1f}, 6 dB {np.mean(np.array(a)>6)*1200:.2f}, 10 dB {np.mean(np.array(a)>10)*1200:.2f}, usual {np.median(a):.2f}' for t,a in zip(('250 to 1000 Hz','1 to 6 kHz'),J)),'| worst',sorted(W,reverse=True)[:6])
