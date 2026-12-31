"""What turn.cjs drew. A room that holds still: turn right round and what was louder in the left ear in the first 10 to 60 ms is louder in the right.
   So the lean (left less right, dB) facing 0 and 180 degrees should be opposite: 'moved' is half their sum (0 is right), 'told' half their difference (how much there is to hear)."""
import sys,json,numpy as np
from scipy.signal import butter,sosfiltfilt,firwin,fftconvolve
sr=48000;d=sys.argv[1];R=json.load(open(d+'/rows.json'));bp=butter(4,[500,4000],'band',fs=sr,output='sos');db=lambda x:10*np.log10(x+1e-20)
S={}
for r in R:
    x=np.fromfile(f"{d}/{r['f']}.f32",'f4').reshape(-1,2).astype(float)
    if 'h' in r:
        y=sosfiltfilt(bp,x,axis=0);i=int(np.argmax(abs(y).sum(1)>.2*abs(y).sum(1).max()));e=lambda a,b:(y[max(0,i+int(a*sr/1000)):i+int(b*sr/1000)]**2).sum(0)
        S[r['name'],r['h'],r['turn']]=dict(lean=db(e(10,60)[0])-db(e(10,60)[1]),late=db(e(80,400)[0])-db(e(80,400)[1]),c50=db(e(-2,50).sum())-db(e(50,1400).sum()),all=db(e(-2,1400).sum()),ms=r['ms'])
names=sorted({k[0] for k in S})
print('room                        moved  told | moved  told   (kept by direction | not)   C50 change facing 0 90 180 270, loudness change')
M=[]
for n in names:
    try:q=[[S[n,h,t] for h in range(4)] for t in(True,False)]
    except KeyError:continue
    v=[]
    for a in q:v+=[(a[0]['lean']+a[2]['lean'])/2,(a[0]['lean']-a[2]['lean'])/2]
    c=[q[0][h]['c50']-q[1][h]['c50'] for h in range(4)];l=[q[0][h]['all']-q[1][h]['all'] for h in range(4)];M.append([abs(v[0]),abs(v[1]),abs(v[2]),abs(v[3]),*c,*l]);print(f"{n[:27]:27s}",' '.join(f'{a:5.1f}' for a in v[:2]),'|',' '.join(f'{a:5.1f}' for a in v[2:]),'  ',' '.join(f'{a:5.1f}' for a in c),'  ',' '.join(f'{a:5.2f}' for a in l))
M=np.array(M);print(f'{len(M)} rooms, size of: moved {M[:,0].mean():.1f} told {M[:,1].mean():.1f} | moved {M[:,2].mean():.1f} told {M[:,3].mean():.1f}. C50 change middle {np.median(M[:,4:8]):.1f}, worst {M[:,4:8].min():.1f}. Loudness at most {abs(M[:,8:]).max():.2f} dB. Computing {np.sum([v["ms"] for k,v in S.items() if k[2]])/np.sum([v["ms"] for k,v in S.items() if not k[2]]):.2f} times')
for r in sorted((r for r in R if 'k' in r),key=lambda r:(r['name'],r['k'],not r['turn'])):
    x=np.fromfile(f"{d}/{r['f']}.f32",'f4').reshape(-1,2)[int(1.5*sr):int(8.3*sr)].astype(float);t=np.arange(len(x))/sr;res=x.copy();B=[]
    for f in(331,997,2503,5003):
        z=x*np.exp(-2j*np.pi*f*t)[:,None];c,w=[np.stack([fftconvolve(z[:,i],firwin(4801,k,fs=sr),'same') for i in(0,1)],1) for k in(38,150)];m=slice(4800,-4800);B.append(db((abs(w-c)[m]**2).sum())-db((abs(c)[m]**2).sum()));res-=2*np.real(w*np.exp(2j*np.pi*f*t)[:,None])
    q=res[7200:-7200];p=np.convolve((q**2).sum(1),np.ones(96)/96,'same');n=(x**2).sum(1).mean();print(f"{r['name'][:24]:24s} {r['k']:6}{'by direction' if r['turn'] else 'old way':13} heard {r['heard']:.3f} buzz dB",' '.join(f'{a:6.1f}' for a in B),f'| tick {db(p.max()/n):.0f}, usual {db(np.median(p)/n):.0f}')
