"""Can you tell where you are with nobody speaking? Compares a few seconds of every room, and any recorded levels.
  for i in 0..11: TOUR=1 node stealth/tests/record.js DIR/tI.wav I      then  python stealth/tests/spaces.py DIR"""
import json,sys,subprocess,numpy as np
from pathlib import Path
D=Path(sys.argv[1]);sr=48000;F={};edges=np.geomspace(60,14000,15)
def load(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
for f in sorted(D.glob('[0-9]*.wav'),key=lambda p:int(p.stem)):
    a=load(f);L,R=[10*np.log10((a[:,c]**2).mean()+1e-12) for c in(0,1)]
    w=a[:len(a)//(sr*3)*(sr*3)].reshape(-1,sr*3,2);e=10*np.log10((w**2).mean(1)+1e-9);lean=(e[:,0]-e[:,1])[e.max(1)>-50];lv=10*np.log10((w**2).mean((1,2))+1e-9)
    print(f"{f.stem:>2} {len(a)/sr:5.0f}s peak {abs(a).max():.2f} rms {(L+R)/2:6.1f} dB  left-right {L-R:+.1f}  3 s windows leaning >6 dB: left {np.mean(lean>6):.0%} right {np.mean(lean<-6):.0%}  quiet {np.percentile(lv,10):.0f} loud {np.percentile(lv,95):.0f}")
def bands(m):
    P=abs(np.fft.rfft(m*np.hanning(len(m))))**2;hz=np.fft.rfftfreq(len(m),1/sr);return 10*np.log10(np.array([P[(hz>=p)&(hz<q)].sum()/len(m)**1+1e-7 for p,q in zip(edges,edges[1:])]))
for f in sorted(D.glob('t*.wav')):
    a=load(f);
    for x in json.loads(f.with_suffix('.json').read_text()):
        if 'title' not in x:continue
        y=a[int(x['start']*sr):int((x['start']+x['len'])*sr)];m=y.mean(1);c=int(3.35*sr) # the click
        env=np.array([10*np.log10((m[c+int(t*sr):c+int((t+.05)*sr)]**2).mean()+1e-9) for t in(.08,.25,.5,1,1.8)]);floor=10*np.log10((m[int(.2*sr):int(.58*sr)]**2).mean()+1e-9)
        F[x['title']]=np.concatenate([bands(m[c+int(.08*sr):c+int(1.2*sr)])*.8,bands(m[int(.1*sr):int(.58*sr)])*.6,(env-env[0])*1.0,[env[0],floor]]);print(f"{x['title']:12} bed {floor:4.0f}  after the click",' '.join(f'{v:4.0f}' for v in env))
if F:
    n=list(F);X=np.array([F[k] for k in n]);d=np.sqrt(((X[:,None]-X[None])**2).mean(2));np.fill_diagonal(d,99);print('\nclosest')
    for i in np.argsort(d,axis=None)[::2][:22]:p,q=divmod(i,len(n));print(f"{d[p,q]:5.1f}  {n[p]}  {n[q]}")
    print('middle distance',round(float(np.median(d)),1))
