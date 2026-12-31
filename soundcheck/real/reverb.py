"""How far is our reverb from the real room's, in the same room, at the same spots?
     python3 real/reverb.py ENGINE_ROOT ROOMS.json OUT [--push 0] [--only a,b] [--say]
     The rooms to work with: /mnt/project-files/acoustic-world/real-world/tuning/pairs.json. The kept-back list is only for the score of a finished version.
     The fade is copied from the recordings, so this says nothing about how long the engine makes a room ring when left to itself.
ROOMS.json: {"name": {"size": [across, along, high], "omni": true, "ears": true if made with a head, "spots": [{"file": "x.flac", "src": [x, z, y], "ear": [x, z, y]}]}}, metres, from any point; files beside ROOMS.json.
For each spot in a real room the engine makes the same room: same size, same distance, and a fade copied from the recordings, so what is left is how the reverb behaves.
Every part is given two ways:
  off    ours less real, in its own unit, with a sign. For `heavy`, + means ours is heavier.
  times  how far ours is from the recording made at that spot, divided by how far two real recordings in that room are from each other once distance is
         taken out. 1: ours is as close as a second real recording. 2: twice as far. A reverb that never changes can score .7 here, so look at the next two.
  moves  how much ours changes from spot to spot in one room, over how much the real one does. 1 is right. Near 0 is the same reverb everywhere.
  apart  both at once: the whole spread of ours against the whole spread of the real room, 0 the same, 1 as far off as a real room's own spread.
The one figure is the middle over rooms of `apart`, then the mean over parts. --check sets half of each room's real spots against the other half, which shows what is as good as real."""
import sys,os,json,subprocess,warnings,numpy as np,soundfile as sf
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
warnings.filterwarnings('ignore')
A=[a for a in sys.argv[1:] if a[:2]!='--'];opt=lambda n,d=None:next((sys.argv[i+1] for i,a in enumerate(sys.argv[:-1]) if a=='--'+n),d)
for n in('push','only'):
    v=opt(n)
    if v in A:A.remove(v)
HERE=Path(__file__).parent;sys.path.insert(0,str(HERE))
F=[125,250,500,1000,2000,4000,8000];SR=48000
# a boxed loudspeaker sends less round the room than one that plays all ways. dB, by octave, for a two-way speaker of this size: a rule of thumb
BEAM=np.array([.5,1.5,3,4.5,6,7,8.])
PARTS=dict(fade='how long it rings, middle octaves (log2)',low_fade='the same, 125 and 250 Hz (log2)',heavy='reverb against the direct sound, 500 to 4,000 Hz (dB)',boom='reverb at 125 and 250 Hz against 1,000 and 2,000 (dB)',
 late='sound after 50 ms against before (dB)',late_low='the same at 125 and 250 Hz (dB)',bend='first 10 dB of the fade against the rest (log2)',tail='last part of the fade against the middle (log2)',
 grain='how thick the echoes are, 10 to 120 ms (1 is noise)',rough='bumps in the fade (dB)',spiky='how much single echoes stand out (log)',first='sound 5 to 20 ms after the first (dB)')
def band(x,f):
    from scipy.signal import butter,sosfiltfilt
    return sosfiltfilt(butter(4,[f/2**.5,min(f*2**.5,SR*.49)],'band',fs=SR,output='sos'),x,axis=0)
def slope(m,lo,hi,dt):
    """decay time between two levels of the backwards sum, noise already off"""
    s=np.cumsum(m[::-1])[::-1];s=10*np.log10(s/s[0]+1e-30);a=np.flatnonzero(s<lo);b=np.flatnonzero(s<hi)
    if not len(a) or not len(b) or b[0]-a[0]<3:return np.nan
    k=np.arange(a[0],b[0]);return -60/np.polyfit(k*dt,s[k],1)[0]
def marks(x,head=None):
    """head: dB by octave that a head adds to a sound straight ahead over one from all round; taken off, to stand beside a plain microphone"""
    from scipy.ndimage import maximum_filter1d
    x=x if x.ndim==2 else x[:,None];both=x;x=x[:,:1]   # one ear beside one microphone: two added together would smooth the fade
    p=sum(band(x,f)**2 for f in(1000,2000,4000)).sum(1);p=np.convolve(p,np.ones(24)/24,'same');i0=int(np.argmax(p>.2*p[:int(.4*SR)].max()));x=x[max(0,i0-240):];both=both[max(0,i0-240):];i0=min(i0,240);o={};R={}
    for j,f in enumerate(F):
        e=(band(x,f)**2).sum(1);w=int(max(.0025,1.2/f)*SR);tail=e[-max(960,len(e)//10):];noise=float(np.mean(tail))
        g=e[:len(e)//48*48].reshape(-1,48).mean(1);sm=np.convolve(g,np.ones(20)/20,'same');k0=int(np.argmax(sm));low=np.flatnonzero(sm[k0:]<noise*3);end=(k0+(low[0] if len(low) else len(sm)-k0))*48
        q=np.maximum(e-noise,0)[:end] if end<len(e)*.9 else e;direct=q[max(0,i0-w):i0+w].sum()*(10**(-head[j]/10) if head is not None else 1);c=lambda a,b:q[min(len(q),i0+int(a*SR)):i0+int(b*SR)].sum()+1e-20;rv=q[i0+w:].sum()+1e-20
        m=np.maximum(g[i0//48:end//48]-noise,0)
        R[f]=dict(T=slope(m,-5,-25,.001),E=slope(m[2:],-.5,-10,.001),L=slope(m,-20,-32,.001),drr=10*np.log10(rv/direct),late=10*np.log10(c(.05,2)/(c(w/SR,.05)+direct)),first=10*np.log10(c(.005,.02)/direct) if f>=1000 else np.nan)
        t=np.arange(len(m))*.001;w5=m[:len(m)//5*5].reshape(-1,5).mean(1);t5=np.arange(len(w5))*.005;u=(t5>.04)&(w5>w5.max()*1e-4)
        if u.sum()>12:l=10*np.log10(w5[u]);R[f]['rough']=(l-np.polyval(np.polyfit(t5[u],l,2),t5[u])).std()
        else:R[f]['rough']=np.nan
    g=lambda k,fs:float(np.nanmean([R[f][k] for f in fs]));L2=np.log2
    mid=[500,1000,2000,4000];lo=[125,250]
    o['T']=[R[f]['T'] for f in F];o['fade']=float(np.nanmean([L2(R[f]['T']) for f in mid]));o['low_fade']=float(np.nanmean([L2(R[f]['T']) for f in lo]));o['heavy']=g('drr',mid);o['boom']=g('late',lo)-g('late',[1000,2000])
    o['late']=g('late',mid);o['late_low']=g('late',lo);o['bend']=float(np.nanmean([L2(R[f]['E']/R[f]['T']) for f in mid]));o['tail']=float(np.nanmean([L2(R[f]['L']/R[f]['T']) for f in mid]));o['rough']=g('rough',mid);o['first']=g('first',[1000,2000,4000])
    z=sum(band(x[:,0],f)/np.sqrt((band(x[:,0],f)[i0+240:i0+9600]**2).mean()+1e-30) for f in(1000,2000,4000))[i0:];D=[];K=[]
    for a,b in((10,25),(25,50),(50,120)):
        s=z[int(a*48):int(b*48)]
        if len(s)<480:continue
        h=np.sqrt(np.convolve(s**2,np.ones(480)/480,'same')+1e-20);q=s/h;D.append(np.mean(abs(q)>1)/.3173);K.append(np.log(np.mean(q**4)/np.mean(q**2)**2))
    o['grain']=float(np.mean(D));o['spiky']=float(np.mean(K))
    if both.shape[1]==2:
        for n,a,b in(('ears_early',5,80),('ears_late',80,300)):
            v=[]
            for f in(500,1000,2000):
                s=band(both,f)[i0+a*48:i0+b*48]
                if len(s)<960:continue
                c=[abs((s[48:-48,0]*s[48+k:len(s)-48+k,1]).sum()) for k in range(-48,49,3)];v.append(max(c)/np.sqrt((s[:,0]**2).sum()*(s[:,1]**2).sum()+1e-30))
            o[n]=float(np.mean(v)) if v else np.nan
    return o
def read(f):
    x,sr=sf.read(f);x=x if x.ndim==2 else x[:,None]
    if sr!=SR:
        from scipy.signal import resample_poly;x=resample_poly(x,SR,sr)
    return x
def one(a):f,h=a;return marks(read(f),h)
def render(root,places,out):
    """in pieces, side by side"""
    from steady import steady
    os.makedirs(out,exist_ok=True);ir=steady(root,out);K=list(places);P=[]
    for i in range(3):
        k=K[i::3]
        if not k:continue
        json.dump({n:places[n] for n in k},open(f'{out}/p{i}.json','w'));P.append(subprocess.Popen(['node',ir,f'{out}/p{i}.json',out],env={**os.environ,'ROOT':root},stdout=subprocess.DEVNULL))
    assert not any(p.wait() for p in P)
def main():
    root,rooms,out=[os.path.abspath(a) for a in A[:3]];push=float(opt('push','0'));J=json.load(open(rooms));base=os.path.dirname(rooms);only=opt('only');J={k:v for k,v in J.items() if not only or k in only.split(',')};pool=ProcessPoolExecutor(4)
    jobs=[(n,i,os.path.join(base,s['file'])) for n,r in J.items() for i,s in enumerate(r['spots'])];real=dict(zip([(n,i) for n,i,_ in jobs],pool.map(one,[(f,None) for *_,f in jobs])))
    P={};box=dict(x=[-60,60],z=[-60,60],high=60)
    for k in range(12):P[f'head{k}']=dict(world=dict(rooms=dict(r=box)),**{'from':dict(x=0,z=-2,y=1.5)},ear=dict(x=0,z=0,h=k*np.pi/6),push=0,secs=.5,part='straight')
    for n,r in J.items():
        w,l,h=r['size'];p=np.array([s['src'] for s in r['spots']]+[s['ear'] for s in r['spots']],float);mid=np.array(r['middle']) if 'middle' in r else (p[:,:2].min(0)+p[:,:2].max(0))/2;m=np.array([[real[n,i]['T'][j] for j in range(7)] for i in range(len(r['spots']))]);T=np.nanmedian(m,0);ok=np.isfinite(T);T=np.interp(range(7),np.flatnonzero(ok),T[ok]);lasts=[float(v) for v in(T[0],*T,T[-1]*.8)]
        for i,s in enumerate(r['spots']):
            c=lambda q:(float(np.clip(q[0]-mid[0]+w/2,.3,w-.3)),float(np.clip(q[1]-mid[1]+l/2,.3,l-.3)));a,b=c(s['src']),c(s['ear'])
            P[f'{n}~{i}']=dict(world=dict(rooms=dict(r=dict(x=[0,w],z=[0,l],high=h,wall='plaster' if w*l*h<600 else 'stone',floor='wood',lasts=lasts,out=[0]*9))),**{'from':dict(x=a[0],z=a[1],y=max(.3,s['src'][2]),**({'round':True} if r.get('omni') else {}))},ear=dict(x=b[0],z=b[1],h=float(np.arctan2(a[0]-b[0],-(a[1]-b[1]))+s.get('head',0)*np.pi/180)),push=push,secs=float(np.clip(max(lasts)*1.3,1,5)))
    render(root,P,out+'/w');H=[]
    for k in range(12):
        x=read(f'{out}/w/head{k}.wav');H.append([(band(x[:,:1],f)**2).sum() for f in F])
    H=np.array(H);head=10*np.log10(H[0]/H.mean(0))
    ours=dict(zip([(n,i) for n,i,_ in jobs],pool.map(one,[(f'{out}/w/{n}~{i}.wav',None if J[n].get('ears') else head) for n,i,_ in jobs])));res={}
    check='--check' in sys.argv   # what is as good as real: every other real spot of a room against the ones between (half as many of each, so a little pessimistic)
    if check:ours=real
    for n,r in J.items():
        N=len(r['spots']);d=np.array([np.linalg.norm(np.subtract(s['src'],s['ear'])) for s in r['spots']]);R={};bm=0 if r.get('omni') else BEAM
        for k in [*PARTS,'ears_early','ears_late']:
            if k not in real[n,0]:continue
            a=np.array([real[n,i][k] for i in range(N)]);b=np.array([ours[n,i][k] for i in range(N)])
            if k=='heavy' and not r.get('omni'):a=a+BEAM[2:6].mean();b=b+BEAM[2:6].mean()*check
            if k=='first' and not r.get('omni'):a=a+BEAM[3:6].mean();b=b+BEAM[3:6].mean()*check
            ok=np.isfinite(a)&np.isfinite(b)
            if ok.sum()<5:continue
            a,b,q=a[ok],b[ok],np.log(d[ok]);fit=lambda v:v-np.polyval(np.polyfit(q,v,1),q) if np.ptp(q)>.25 else v-v.mean()
            if check:
                e=fit(a)[np.argsort(q)];e,g=e[::2],e[1::2];sa=np.sqrt((fit(a)**2).sum()/max(1,len(a)-2));u=[float(np.sqrt((v**2).sum()/max(1,len(v)-1))) for v in(e,g)];off=float(g.mean()-e.mean())
                R[k]=dict(off=off,times=1.,real_moves=u[0],ours_moves=u[1],apart=float(np.hypot(off,u[1]-u[0])/(sa+1e-9)));continue
            ra,rb=fit(a),fit(b);dof=max(1,len(a)-2);sa,sb=np.sqrt((ra**2).sum()/dof),np.sqrt((rb**2).sum()/dof);R[k]=dict(off=float((b-a).mean()),times=float(np.sqrt(((b-a)**2).mean())/(sa*2**.5+1e-9)),real_moves=float(sa),ours_moves=float(sb),apart=float(np.hypot((b-a).mean(),sb-sa)/(sa+1e-9)))
        res[n]=R
    json.dump(res,open(out+'/reverb.json','w'));ks=[k for k in [*PARTS,'ears_early','ears_late'] if any(k in R for R in res.values())];gm=lambda v:float(np.exp(np.mean(np.log(np.maximum(v,1e-3))))) if len(v) else float('nan')
    print(f"{'part':11s}{'off':>7s}{'times':>7s}{'moves':>7s}{'apart':>7s}");tot=[]
    for k in ks:
        V=[R[k] for R in res.values() if k in R];t=float(np.median([v['apart'] for v in V]));tot.append(t);print(f"{k:11s}{np.mean([v['off'] for v in V]):+7.2f}{gm([v['times'] for v in V]):7.2f}{gm([v['ours_moves']/(v['real_moves']+1e-9) for v in V]):7.2f}{t:7.2f}   {PARTS.get(k,'how alike the two ears are, 1 is the same')}"+('   '+'  '.join(f"{n} {R[k]['off']:+.2f}/{R[k]['ours_moves']/(R[k]['real_moves']+1e-9):.1f}" for n,R in res.items() if k in R) if '--say' in sys.argv else ''))
    print(f'THE ONE FIGURE {np.mean(tot):.2f}   ({len(res)} rooms, {len(jobs)} spots, push {push:g}; 0 is the real room itself)')
if __name__=='__main__':main()
