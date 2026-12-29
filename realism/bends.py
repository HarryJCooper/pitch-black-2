"""Two openings in a row, against wave theory.   python realism/bends.py [ENGINE_ROOT]
A sound, a wall with a gap, two metres of space, another wall with a gap somewhere else, a listener. The walls soak up what hits them, so only bending is tested; what a room adds is worked out elsewhere.
2D, as corners.py is: a source as tall as the scene, compared with the same thing with no walls. Octaves at 250 Hz, 1 kHz and 4 kHz.
2.18: 0.6 dB off through one opening and 2.3 through two, neither too loud nor too quiet. So the engine may go on adding up the losses of two things in a row."""
import json,os,subprocess,sys
import numpy as np
from scipy.special import hankel1
ROOT=os.path.abspath(next((a for a in sys.argv[1:] if a[0]!='-'),None) or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
C=343;F=(250,1000,4000)
def level(gaps,ears,k):
    """The wave handed on from opening to opening: every point of a gap sends on what reached it (the Rayleigh-Sommerfeld integral, with the slant of a screen that soaks up what hits it, (1+cos)/2)."""
    def on(P,u,Q): # from points P carrying u (already times their width) to points Q
        d=np.hypot(Q[:,None,0]-P[None,:,0],Q[:,None,1]-P[None,:,1]);c=(Q[:,None,1]-P[None,:,1])/d;return (.5j*k*hankel1(1,k*d)*(1+c)/2)@u
    h=min(.02,2*np.pi/k/10);E=np.array(ears,float);u=P=None
    for z,(a,b) in gaps:
        n=int(np.ceil((b-a)/h));x=a+(np.arange(n)+.5)*(b-a)/n;Q=np.stack([x,np.full(n,z)],1);v=hankel1(0,k*np.hypot(x,z)) if u is None else on(P,u,Q);P,u=Q,v*(b-a)/n
    return abs(on(P,u,E)/hankel1(0,k*np.hypot(E[:,0],E[:,1])))**2
GAPS=[(1,2)],[(-.5,.5)],[(1,2),(1,2)],[(1,2),(-2,-1)],[(1,2),(3,4)],[(-.5,.5),(1.5,2.5)],[(-.5,.5),(-.5,.5)]
EARS=[(-3,6),(-1,6),(0,6),(1.5,6),(3,6),(0,4.8),(3,4.8)]
def truth():
    return np.array([np.stack([-10*np.log10(np.mean([level([(2+2*i,v) for i,v in enumerate(g)],EARS,2*np.pi*f*2**o/C) for o in np.linspace(-.5,.5,31)],0)) for f in F],1) for g in GAPS])
JS=r"""const fs=require('fs');require('vm').runInThisContext(fs.readFileSync(process.argv[1]+'/pb3d/world.js','utf8').split('const PBWorld=')[0]);const [G,E]=JSON.parse(process.argv[2]),O=[];
for(const g of G){const z=[-2,2,4,9],R={},D=[];if(g.length<2)z.splice(2,1);for(let i=0;i<z.length-1;i++)R['r'+i]={x:[-8,8],z:[z[i],z[i+1]],high:60,dead:true,wall:'stone'};g.forEach((v,i)=>D.push({id:'d'+i,a:'r'+i,b:'r'+(i+1),x:(v[0]+v[1])/2,z:z[i+1],w:v[1]-v[0],high:60,kind:'gap'}));
 const s=new PBSpace.Space({rooms:R,doors:D},0);O.push(E.map(([x,z])=>{const a=s.arrive(s.from({x,z,h:0}),{x:0,z:0}),d=Math.hypot(x,z);return a.air?[0,1,2].map(i=>a.air.loss[i]+20*Math.log10((a.air.gain??a.air.len)/d)):[99,99,99]}))}
console.log(JSON.stringify(O))"""
def ours():return np.array(json.loads(subprocess.run(['node','-e',JS,ROOT,json.dumps([[list(v) for v in g] for g in GAPS]).join(['[',','+json.dumps(EARS)+']'])],capture_output=True,text=True,check=True).stdout))
if __name__=='__main__':
    T=truth();U=ours()
    for g,t,u in zip(GAPS,T,U):
        print('gaps',g)
        for e,a,b in zip(EARS,t,u):print('   ear %-10s true '%(e,),' '.join('%5.1f'%v for v in a),'  ours ',' '.join('%5.1f'%v for v in b))
    for n,k in (('one opening',slice(0,2)),('two openings',slice(2,None))):
        d=(U[k]-T[k]).reshape(-1,3);print('%-13s ours too quiet by (250, 1k, 4k)'%n,np.round(d.mean(0),1),'  typical miss',np.round(abs(d).mean(0),1),'  all %.1f dB'%abs(d).mean())
