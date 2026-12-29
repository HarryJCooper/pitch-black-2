"""Do outdoor places ring like real ones?   python realism/outdoors.py [ENGINE_ROOT] [--out DIR]
outdoors.json: a courtyard in Granada and a snowy wood in Koli with measured decays, and a street in Nantes with little more than a range.
yards.json: nine more yards at 500 Hz. Each is taken as a square of the same area and height, with walls that lose 4% and ground that loses 5%, because the paper doesn't say; the gaps between buildings count as wall that sends nothing back.
A step is 10% of a decay. The figures were gathered by Harry's Antigravity agents, most of them read off graphs."""
import json,os,subprocess,sys
import numpy as np,soundfile as sf
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
from score import click,CAP
from measure import band
def fall(y,sr,a,b):
    e=np.cumsum((y**2).sum(1)[::-1])[::-1];d=10*np.log10(e/e[0]+1e-30);i=np.flatnonzero((d<=a)&(d>=b));return -60/np.polyfit(i/sr,d[i],1)[0]
def main():
    a=sys.argv[1:];out='/tmp/realism'
    if '--out' in a:i=a.index('--out');out=a[i+1];del a[i:i+2]
    root=os.path.abspath(a[0]) if a else os.path.dirname(H);os.makedirs(out,exist_ok=True);O=json.load(open(H+'/outdoors.json'));click({k:{x:v[x] for x in('world','push','secs','from','ear')} for k,v in O.items()},root,out+'/outdoors.json',out+'/outdoors');S=[]
    for k,v in O.items():
        x,sr=sf.read(f'{out}/outdoors/{k}.wav');x=x[int(np.argmax((x**2).sum(1)))+96:];t=[fall(band(x,f,sr),sr,-5,-35) for f in(125,250,500,1000,2000,4000,8000)];r=v['ref'];real=(r.get('T30_oct') or r.get('T_oct') or [None]*8)[1:];seen=(r.get('T30_copied') or [None]*8)[1:]
        print(f'{k:18} ours',' '.join(f'{q:5.2f}' for q in t),'  real',' '.join(f'{q:5.2f}' if q else '    -' for q in (real if real[0] else seen)),'(not scored)' if any(seen) else '')
        if real[0]:S.append(np.mean([min(CAP,abs(np.log(p/q))/np.log(1.1)) for p,q in zip(t,real)]))
    Z=json.load(open(H+'/yards.json'))['zones'];box=[(A**.5,h,.04*(1-o)+o,.05) for o,A,h,_,_ in Z.values()]
    js="require('vm').runInThisContext(require('fs').readFileSync(process.argv[1],'utf8').split('const PBWorld=')[0]);const m=a=>({soak:[a,a,a],stop:[12,25,42]});console.log(JSON.stringify(JSON.parse(process.argv[2]).map(([L,H,w,f])=>new PBSpace.Space({rooms:{y:{x:[0,L],z:[0,L],high:H,open:'courtyard',wall:m(w),floor:m(f),full:0}}},0).rooms[0].tone[3])))"
    ours=json.loads(subprocess.run(['node','-e',js,root+'/pb3d/world.js',json.dumps(box)],check=True,capture_output=True,text=True).stdout);q=[a/((l+h)/2) for a,(_,_,_,l,h) in zip(ours,Z.values())]
    print('nine yards at 500 Hz, ours over real: '+' '.join(f'{v:.2f}' for v in q));S.append(np.mean([min(CAP,abs(np.log(v))/np.log(1.1)) for v in q]))
    print('steps away: '+' '.join(f'{v:.2f}' for v in S)+f'   outdoors {np.mean(S):.2f}')
if __name__=='__main__':main()
