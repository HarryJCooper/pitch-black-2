"""Is an echo too bright, or do its highs hang on too long? Each place is compared with measured rooms that ring about as long.
  python3 soundcheck/bright.py ROOMS_FOLDER OUT [OUT2 ...]       OUT is what bright-probe.cjs wrote
  python3 soundcheck/bright.py --test ROOMS_FOLDER               made-up rooms with known answers
ROOMS_FOLDER holds wavs of real rooms answering a click, one per file. All numbers for highs are against the same recording's own
first sound, so a dull or bright click does not matter.
  ring    seconds for middle tones (500 Hz to 1 kHz) to fall by 60 dB
  highs   how long 4 and 8 kHz ring, as a share of that
  over    how many dB more 4 to 8 kHz there is in the echo, after .1, .3 and .6 s, than in the five real spaces nearest in ring
  past    how many dB brighter it is than the brightest of those rooms. This, not 'over', says that a place is wrong
  most    the longest 8 kHz can ring in air alone, about 1.7 s at 20 degrees and half humidity. Nothing real is above it"""
import sys,json,re,warnings
from pathlib import Path
import numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
warnings.filterwarnings('ignore','(All-NaN|Mean of empty)')
SR=48000;B=[125,250,500,1000,2000,4000,8000];AIR=[60/(343*a) for a in(.00045,.0013,.0027,.0047,.0099,.0297,.105)]   # dB a metre, ISO 9613-1
def band(x,f):return sosfiltfilt(butter(4,[f/2**.5,f*2**.5],'band',fs=SR,output='sos'),x,axis=0)
def look(x):
    x=x if x.ndim==2 else x[:,None];p=(x**2).sum(1);i0=int(np.argmax(p>.1*p.max()));T=[];D=[];L=[];n=480
    for f in B:
        y=(band(x,f)**2).sum(1);d=y[max(0,i0-int(1.5/f*SR)-60):i0+int(max(.0025,1.5/f)*SR)].sum();e=y[i0:];e=e[:len(e)//n*n].reshape(-1,n).sum(1);tail=e[-max(5,len(e)//10):]
        noise=max(float(np.median(tail)),float(e.max())*1e-6/4);pk=int(e[:30].argmax());over=np.flatnonzero(np.convolve(e,np.ones(3)/3,'same')[pk:]<noise*4+1e-22*d);end=pk+(over[0] if len(over) else len(e)-pk)
        # the straight part of the fall, from 60 ms on, down to where the noise begins
        q=np.maximum(e[:end]-noise,0);s=np.cumsum(q[::-1])[::-1] if end else np.zeros(1);s=10*np.log10(s/max(s.max(),1e-30)+1e-12);k=6 if len(s)>9 and s[6]>s[0]-20 else 2
        if len(s)>6 and e.max()>0:
            top=s[k];i=np.flatnonzero((np.arange(len(s))>=k)&(s>top-25)&(s>s[-3]+4));T.append(-60/np.polyfit(i*.01,s[i],1)[0] if len(i)>4 and s[i[0]]-s[i[-1]]>8 else np.nan)
        else:T.append(np.nan)
        D.append(d);L.append([max(e[int(t*100):int(t*100)+w].mean()-noise,noise*.5+1e-24*d) if int(t*100)+w<=end else np.nan for t,w in((.08,5),(.25,10),(.5,20))])
    T=np.array(T);D=np.array(D);L=np.array(L).T/D;ring=float(np.sqrt(T[2]*T[3])) if np.isfinite(T[2:4]).all() else float(np.nanmean(T[2:4])) if np.isfinite(T[2:4]).any() else np.nan
    # highs in the echo against middle tones in the echo, both against the first sound
    tilt=10*np.log10(np.stack([L[:,5],L[:,6]],1))-10*np.log10(L[:,2:4].mean(1))[:,None]
    return dict(T=T,ring=ring,highs=T[5:]/ring,tilt=tilt,amount=10*np.log10(L[0,2:4].mean()))
def real(folder):
    R=[]
    for f in sorted(Path(folder).glob('*.wav')):
        x,sr=sf.read(f);assert sr==SR,f
        R.append(dict(look(x),name=f.stem))
    return [r for r in R if np.isfinite(r['ring'])]
def space(name):
    """Recordings of one room count once, and so do one building's corridors and stairs, or they outvote every hall."""
    if any(w in name for w in('corridor','hallway','stairway')):return name.split('_')[0]+' passages'
    return re.sub(r'_(\d+m?|near|far|[ab])$','',name)
def spaces(R):
    G={}
    for r in R:G.setdefault(space(r['name']),[]).append(r)
    return [dict(name=n,ring=float(np.exp(np.mean([np.log(o['ring']) for o in g]))),highs=np.nanmean([o['highs'] for o in g],0),tilt=np.nanmean([o['tilt'] for o in g],0)) for n,g in G.items()]
def against(r,R,k=5):
    """The real spaces nearest in ring, by ratio. past: dB beyond the brightest of them, 0 when inside what they do."""
    q=sorted(spaces(R),key=lambda o:abs(np.log(o['ring']/r['ring'])))[:k];past=np.maximum(r['tilt']-np.nanmax([o['tilt'] for o in q],0),0);h=np.nanmedian([o['highs'] for o in q],0);t=np.nanmedian([o['tilt'] for o in q],0);far=abs(np.log(q[k//2]['ring']/r['ring']))>np.log(1.6)
    return dict(highs=h,over=r['tilt']-t,past=past,near=[o['name'] for o in q],far=far)
def cuts(o):
    """Each place's click and what follows. A busy computer drops moments of the recording, so each click is looked for from just after the last one."""
    x=np.fromfile(o+'.f32',np.float32).reshape(-1,2).astype(float);a=abs(x).max(1);R=json.loads(Path(o+'.json').read_text());last=-SR
    for k,r in enumerate(R):
        i=max(last+int(1.2*SR),int((r['at']-4)*SR),0);j=int((r['at']+.4)*SR);w=a[i:j]
        if len(w)<SR//4 or w.max()<1e-5:yield r['name'],None;continue
        at=i+int(np.argmax(w>.3*w.max()));last=at;y=x[max(0,at-480):at+int((r['secs']-.3)*SR)];yield r['name'],(y,float(w.max()),round(at/SR-r['at'],2))
def places(o):
    for n,c in cuts(o):yield n,c and dict(look(c[0]),click=c[1],late=c[2])
def test(folder):
    rng=np.random.default_rng(3);bad=0
    for name,T in(('stone hall',[3.4,3.2,3,2.8,2.2,1.5,.8]),('same at every pitch',[2]*7),('small room',[.7,.6,.5,.5,.45,.4,.3]),('highs last longest',[1,1,1,1,1.5,2,2.5])):
        n=6*SR;x=np.zeros((n,2));t=np.arange(n)/SR
        for f,s in zip(B,T):x+=band(rng.standard_normal((n,2)),f)*(10**(-3*t/s))[:,None]*.02*(1000/f)**.5
        x=np.roll(x,480,0);x[:480]=0;x[480]+=1;x+=rng.standard_normal(x.shape)*1e-6;r=look(x);err=r['T']/np.array(T)-1;ok=np.nanmax(abs(err[1:]))<.15;bad+=not ok;print('ok ' if ok else 'BAD',name,'told',np.round(T,2),'measured',r['T'].round(2))
    # a real room with its highs turned up by a known amount after the first sound
    R=real(folder)
    for name in('chapel_aachen_9m','ears_theatre_far'):
        x,_=sf.read(Path(folder)/(name+'.wav'));x=x if x.ndim==2 else x[:,None];i=int(np.argmax((x**2).sum(1)>.1*(x**2).sum(1).max()))+int(.012*SR);y=x.copy();y[i:]+=band(x,8000)[i:]+band(x,4000)[i:];d=(look(y)['tilt']-look(x)['tilt'])[0];ok=abs(d-6).max()<1.5;bad+=not ok;print('ok ' if ok else 'BAD',name,'4 and 8 kHz turned up 6 dB, measured',d.round(1))
    # each real room against the others: how far a true room strays, so what counts as strange
    S=np.array([against(r,[o for o in R if o is not r and space(o['name'])!=space(r['name'])] )['over'] for r in R]);H=np.array([r['highs'] for r in R])
    print('real rooms against each other, dB over at 4 and 8 kHz: 10th, 50th, 90th percentile');[print('  after',t,'s',np.nanpercentile(S[:,i],[10,50,90],axis=0).T.round(1).tolist()) for i,t in enumerate((.1,.3,.6))]
    print('share of the ring kept at 4 and 8 kHz, 10th to 90th',np.nanpercentile(H,[10,50,90],axis=0).T.round(2).tolist());return bad
if __name__=='__main__':
    a=sys.argv[1:]
    if a[0]=='--test':sys.exit(test(a[1]))
    R=real(a[0]);out={}
    for o in a[1:]:
        print(f"\n{Path(o).name:26} ring   125   250   500    1k    2k    4k    8k | highs 4k 8k (real) | dB over real rooms, 4k and 8k after .1 s, .3 s, .6 s")
        rows=[]
        for n,r in places(o):
            if r is None or not np.isfinite(r['ring']):print(f'{n[:26]:26} no echo to measure');continue
            c=against(r,R);rows.append(dict(name=n,click=r['click'],late=r['late'],ring=r['ring'],T=r['T'].tolist(),highs=r['highs'].tolist(),over=c['over'].tolist(),past=c['past'].tolist(),near=c['near'],amount=r['amount'],real=c['highs'].tolist(),impossible=bool(r['T'][6]>AIR[6]*1.1)))
            print(f"{n[:26]:26}{r['ring']:5.2f} "+' '.join(f'{v:5.2f}' for v in r['T'])+f" | {r['highs'][0]:.2f} {r['highs'][1]:.2f} ({c['highs'][0]:.2f} {c['highs'][1]:.2f}) | "+'  '.join(f'{u:+4.0f} {v:+4.0f}' for u,v in c['over'])+f" | past the brightest {np.nanmax(np.nan_to_num(c['past'][:,1])):.0f}"+('  beyond what air allows' if rows[-1]['impossible'] else '')+(' (no real room near)' if c['far'] else ''))
        q=np.array([r['over'] for r in rows]);h=np.array([r['highs'] for r in rows]);print(f"{len(rows)} places. Typical: highs {np.nanmedian(h,0).round(2)}, dB over {np.nanmedian(q,0).round(0).tolist()}. Beyond air: {sum(r['impossible'] for r in rows)}");out[Path(o).name]=rows
    Path(a[1]+'.bright.json').write_text(json.dumps(out))
