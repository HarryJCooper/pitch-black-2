"""Cuts single events (a door, a jangle of keys, a knock) out of real recordings: quiet before, dies away after, not clipped, little room on it.
Prints the best recordings for each target with several takes from each, and writes them to new/shot/."""
import json,os,sys,numpy as np,soundfile as sf,concurrent.futures as cf
import clap
from judge import *
from targets import T
from embed import door
from bellcheck import load
R=48000;cand=json.load(open('meta/cand.json'))
path=lambda i:f'real/{i}.wav' if os.path.exists(f'real/{i}.wav') else f'cand/{i}.wav'
BAD=['birds singing','a person talking','a car passing','music playing','electrical hum and hiss from a bad recording','an echo in a large room']
def events(x,gap,lo,hi):
    e=np.sqrt(np.convolve(x.astype(float)**2,np.ones(480)/480,'same'))[::240]+1e-7;d=20*np.log10(e);fl=np.percentile(d,8);pk=d.max()
    if pk-fl<28:return []
    on=d>max(fl+10,pk-42);g=int(gap*200);idx=np.flatnonzero(on);o=[]
    if not len(idx):return []
    for s in np.split(idx,np.flatnonzero(np.diff(idx)>g)+1):
        a,b=s[0],s[-1];L=(b-a)/200;p=d[a:b+1].max()
        if lo<=L<=hi and p>pk-14:
            k=a+int(np.argmax(d[a:b+1]));low=np.flatnonzero(d[k:]<p-25);rt=(low[0]/200 if len(low) else 9)
            y=x[max(0,a*240-960):min(len(x),b*240+7200)].copy();clip=float(np.mean(abs(y)>.985*max(abs(x).max(),.3)))
            y-=y.mean();n=min(480,len(y)//4);y[:n]*=np.linspace(0,1,n);m=min(9600,len(y)//3);y[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2
            o.append(dict(a=a/200,L=L,snr=float(p-fl),decay=rt,clip=clip,y=y))
    return sorted(o,key=lambda q:-q['snr']+3000*q['clip'])[:8]
LIM={'door_heavy':(.5,.25,4.5),'hatch':(.4,.2,4),'keys':(.3,.3,4),'chain':(.3,.3,4),'knock':(.6,.25,3),'pour':(.4,1,8),'pail':(.3,.15,2.5),'swing_lamp':(.4,.3,5),'rubble':(.6,.6,10),'radio':(.1,.08,3),'drip':(.08,.03,.5)}
def main(n):
    k,a,b,secs,loop,rep=T[n];g,lo,hi=LIM[n]
    def one(i):
        try:return [(i,q) for q in events(load(path(i))[:48000*60],g,lo,hi)]
        except Exception as e:return []
    with cf.ThreadPoolExecutor(3) as p:W=[c for r in p.map(one,cand[n]) for c in r]
    if not W:print('==',n,'nothing');return
    B=np.array(clap.text(['The sound of '+b+'.' for b in BAD]))
    X=clap.audio([door(q['y']) for _,q in W]);J=judge([k]);m=made(k,X,J);l=np.array([like(k,X[j:j+1],C[W[j][0]]['uploader'])[0] for j in range(len(W))]);g=X@np.array(clap.text([f'This is a sound of {K[k][2]}.']))[0];bad=(X@B.T).max(1)
    s=2*m-.006*np.minimum(l,60)-2*(g-bad)-.012*np.array([min(q['snr'],55) for _,q in W])+30*np.array([min(q['clip'],.02) for _,q in W]);by={}
    for j in np.argsort(s):by.setdefault(W[j][0],[]).append(j)
    r=sorted(by,key=lambda i:np.mean([s[j] for j in by[i][:3]]))[:7];print('==',n,'(for',rep+')',len(W),'events');res=[]
    for q,i in enumerate(r):
        js=by[i][:6];print(f'   {i} {C[i]["title"][:44]!r} {C[i]["uploader"]} takes {len(by[i])}: '+'; '.join(f"{W[j][1]['L']:.1f}s made{m[j]:.2f} like{l[j]:.0f} clean{g[j]-bad[j]:.2f} snr{W[j][1]['snr']:.0f} dec{W[j][1]['decay']:.2f}"+(' CLIP' if W[j][1]['clip']>.001 else '') for j in js[:4]))
        for t,j in enumerate(js):
            y=W[j][1]['y'];sf.write(f'new/shot/{n}_{i}_{t}.wav',(y/abs(y).max()*.7).astype(np.float32),R,subtype='PCM_24');res.append(dict(id=i,take=t,at=W[j][1]['a'],L=W[j][1]['L'],made=float(m[j]),like=float(l[j]),clean=float(g[j]-bad[j])))
    json.dump(res,open(f'new/shot/{n}.json','w'),indent=1)
if __name__=='__main__':
    os.makedirs('new/shot',exist_ok=True)
    for n in sys.argv[1:]:main(n)
