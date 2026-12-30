"""Sixteen bare boxes, small, big, long and low, each with hard to soft walls, and six with a soft ceiling, floor or walls and the rest hard, rougher and smoother, against sound followed ray by ray through the same box.   python realism/boxes.py [ENGINE_ROOT] [ANOTHER]
Only the echo is compared, at 1 kHz, in absolute terms: a sound of 1 at a metre in both. Above nought means ours is too loud. Two places in each box. The traced answers are kept in boxes.json.
Nothing in the engine is fitted to these. Up to 2.49 a long soft box was 12 to 18 dB too quiet after a tenth of a second, because its walls were taken to be met equally by all sound."""
import sys,json,os
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H)
import numpy as np,soundfile as sf
from score import click
from measure import band
B=[(0,.02),(.02,.05),(.05,.1),(.1,.15),(.15,.2),(.2,.3),(.3,.5),(.5,.8),(.8,1.2)]
S={'small':(4,4,2.8),'big':(12,10,6),'long':(14,4,3),'low':(10,8,2.6)};W={'hard':[.045,.05,.08],'mid':[.12,.15,.2],'softish':[.28,.3,.32],'soft':[.45,.5,.5]};ROUGH=.4
C={f'{s} {w}':(S[s],W[w],W[w],W[w],ROUGH) for w in W for s in S}
h_,s_=W['hard'],W['soft']   # size, walls, floor, ceiling. These were only looked at once the rule was finished
for r in(.4,.15):
    for n,v in {'office, soft ceiling':((5,4,2.7),h_,h_,s_),'office, soft both':((5,4,2.7),h_,s_,s_),'class, soft ceiling':((10,8,3),h_,h_,s_),'hall, soft both':((14,10,5),h_,s_,s_),'corridor, soft both':((16,2.5,2.7),h_,s_,s_),'soft walls only':((8,6,3),s_,h_,h_)}.items():C[f"{n}{'' if r>.2 else ', smooth'}"]=(*v,r)
def places(d):X,Z,h=d;y=min(1.6,h*.6);return (X*.22,1.5,Z*.3),[(X*.7,y,Z*.75),(X*.5,y,Z*.25)]
def spans(x,on):
    y=(band(x,1000,48000)**2).sum(1);on=int(on*48000);return np.array([10*np.log10(y[on+int(a*48000):on+int(b*48000)].sum()/(b-a)/48000+1e-12) for a,b in B])
if __name__=='__main__':
    a=sys.argv[1:]
    real=json.load(open(os.path.join(H,'boxes.json')));m=lambda s,r:dict(soak=s,stop=[60]*3,rough=r);D='/tmp/realism/boxes';os.makedirs(D,exist_ok=True)
    for root in a or [os.path.join(H,'..')]:
        P={}
        for n,(d,w,fl,ro,rough) in C.items():
            q,es=places(d)
            for i,e in enumerate(es):P[f'{n} {i}']=dict(world={'rooms':{'a':dict(x=[0,d[0]],z=[0,d[1]],high=d[2],wall=m(w,rough),floor=m(fl,rough),roof=m(ro,rough),full=0)},'doors':[]},**{'from':dict(x=q[0],z=q[2],y=q[1])},ear=dict(x=e[0],z=e[2],h=0),push=0,secs=2,part='wet')
        click({**P,'at':dict(P['small hard 0'],part='straight')},root,D+'.json',D);x=np.abs(sf.read(D+'/at.wav')[0]).max(1);t0=np.argmax(x>.3*x.max())/48000;tot=[]
        print(root,'  dB off, by milliseconds after the sound itself:',' '.join(f'{int(a*1000)}-{int(b*1000)}' for a,b in B))
        for n in C:
            r=np.array(real[n]);d=np.array([spans(sf.read(f'{D}/{n} {i}.wav')[0],t0) for i in(0,1)])-r;d=d.mean(0);r=r.mean(0);d[r<r.max()-50]=np.nan;tot.append(np.nanmean(abs(d)));print(f'  {n:29}',' '.join(f'{v:6.1f}' if v==v else '     -' for v in d))
        print('  typical miss, alike all round %.2f dB, uneven %.2f'%(np.mean(tot[:16]),np.mean(tot[16:])))
