"""What a player would hear, measured from full recordings.  hear.py <folder from record.sh>"""
import json,sys,pathlib,subprocess,re,numpy as np
from scipy.signal import butter,sosfilt
R=48000;W=pathlib.Path(sys.argv[1]);only=sys.argv[2:]
def aw(x):
    out=np.zeros_like(x);n=1<<20
    for i in range(0,len(x),n):       # A-weighting in overlapping blocks
        a=max(0,i-9600);b=min(len(x),i+n+9600);y=x[a:b];X=np.fft.rfft(y,axis=0);f=np.maximum(np.fft.rfftfreq(len(y),1/R),1)[:,None]**2
        A=1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2));z=np.fft.irfft(X*A,len(y),axis=0);out[i:min(len(x),i+n)]=z[i-a:i-a+min(n,len(x)-i)]
    return out
order=(0,1,11,12,2,3,13,4,14,5,15,6,16,19,7,17,18,8,9,10);tot=[]
for s in order:
    if only and str(s) not in only: continue
    f=W/f'{s}.pcm';l=W/f'log-{s}.jsonl'
    if not f.exists() or not l.exists(): print(s,'missing');continue
    x=np.fromfile(f,'<i2');x=x[:len(x)//2*2].reshape(-1,2).astype(np.float32)/32768;rows=[json.loads(q) for q in l.read_text().splitlines()]
    snd=[r for r in rows if r[1]!='MODE'];a=aw(x);h=sosfilt(butter(4,[1000,8000],'band',fs=R,output='sos'),x,axis=0)
    fr=480;E=lambda y:10*np.log10((y[:len(y)//fr*fr].reshape(-1,fr,2)**2).mean(1)+1e-10);ea=E(a);eh=E(h);mono=ea.max(1);d=np.maximum(0,np.diff(eh.max(1),prepend=eh[0].max()))
    keys=[r[0] for r in snd if r[1].startswith(('st_','v_','ep_valve','mega_call'))]
    def sc(o): i=((np.array(keys)-o)*100).astype(int);i=i[(i>2)&(i<len(d)-4)];return np.mean([np.minimum(12,d[i+k]) for k in(0,1,2)])
    off=max(np.arange(-.5,3,.01),key=sc);T=lambda t:int((t-off)*100)
    v=[(r[0],r[0]+r[6],r[1]) for r in snd if r[1].startswith('v_') and r[8]!='ambient']
    talk=np.zeros(len(mono),bool)
    for p,q,_ in v: talk[max(0,T(p)):max(0,T(q))]=1
    steps=[r for r in snd if r[1].startswith('st_') and 'turn' not in r[1]];res=[];
    for r in steps:
        i=T(r[0])
        if i<12 or i+8>len(mono): continue
        near=0 if r[2]<0 else 1;res.append((eh[i:i+7,near].max()-np.median(eh[i-9:i-1,near]),ea[i:i+7].max(),(eh[i:i+7,near].max()-eh[i:i+7,1-near].max()),talk[i],r[1][3:-1]))
    gaps=[b-a for a,b in zip([r[0] for r in steps],[r[0] for r in steps][1:])]
    sp=np.array([mono[max(0,T(p)+10):T(q)-10].max() if T(q)-T(p)>40 else np.nan for p,q,_ in v]);spm=np.array([np.percentile(mono[max(0,T(p)):T(q)],70) if T(q)>T(p)+20 and T(q)<len(mono) and T(p)>0 else np.nan for p,q,_ in v])
    before=np.array([np.median(mono[max(0,T(p)-20):max(1,T(p)-3)]) if T(p)>25 else np.nan for p,q,_ in v])
    quiet=mono<-62;runs=[];c=0
    for i,qv in enumerate(quiet):
        c=c+1 if qv else 0
        if c==200: runs.append(round((i-200)/100,0))
    lufs=subprocess.run(['ffmpeg','-hide_banner','-f','s16le','-ar','48000','-ac','2','-i',str(f),'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr;I=re.findall(r'I:\s+(-?[\d.]+) LUFS',lufs)[-1];LRA=re.findall(r'LRA:\s+(-?[\d.]+) LU',lufs)[-1]
    q=np.array([(r0,r1,r2) for r0,r1,r2,t,_ in res if not t]) if res else np.zeros((0,3))
    print(f"{s:>2} {len(x)/R:5.0f}s I {I:>6} LRA {LRA:>4} peak {abs(x).max():.2f} offset {off:.2f} | speech {np.nanmedian(spm):.1f} | steps {len(steps):3} {sorted(set(k for *_,k in res))} rise {np.median(q[:,0]) if len(q) else 0:.0f} dB (weakest tenth {np.percentile(q[:,0],10) if len(q) else 0:.0f}) level {np.median(q[:,1]) if len(q) else 0:.0f} side {np.median(q[:,2]) if len(q) else 0:.0f} | silent {runs[:6]}")
    low=[(n,round(float(m-b),0),round(float(m),0)) for (p,qq,n),m,b in zip(v,spm,before) if m-b<5 and qq-p>1.2]
    faint=[(n,round(float(m),0)) for (p,qq,n),m in zip(v,spm) if m<np.nanmedian(spm)-7 and qq-p>.8]
    if low: print('     speech barely above what came before:',low[:8])
    if faint: print('     faint lines:',faint[:10])
