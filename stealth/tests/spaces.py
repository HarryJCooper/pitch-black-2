"""Can you tell where you are with the speech taken out? Compares every place, and checks balance and level.
  python stealth/tests/spaces.py DIR      (after all.sh DIR)"""
import json,sys,subprocess,numpy as np
from pathlib import Path
D=Path(sys.argv[1]);sr=48000;F={};edges=np.geomspace(60,14000,17)
for f in sorted(D.glob('*.wav'),key=lambda p:int(p.stem) if p.stem.isdigit() else 99):
    if not f.stem.isdigit():continue
    a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
    log=json.loads(f.with_suffix('.json').read_text());rm=[x for x in log if x.get('e')=='room'];end=len(a)/sr
    L,R=[10*np.log10((a[:,c]**2).mean()+1e-12) for c in(0,1)]
    w=a[:len(a)//(sr*3)*(sr*3)].reshape(-1,sr*3,2);e=10*np.log10((w**2).mean(1)+1e-9);lean=(e[:,0]-e[:,1])[e.max(1)>-50]
    lv=10*np.log10((w**2).mean((1,2))+1e-9)
    print(f"{f.stem:>2} {end:5.0f}s peak {abs(a).max():.2f} rms {(L+R)/2:6.1f} dB  left-right {L-R:+.1f}  windows leaning >6 dB: left {np.mean(lean>6):.0%} right {np.mean(lean<-6):.0%}  quiet {np.percentile(lv,10):.0f} loud {np.percentile(lv,95):.0f}")
    say=[(x['t'],x['t']+x['dur']) for x in log if x.get('e')=='say']
    for i,x in enumerate(rm):
        s,t=x['t'],rm[i+1]['t'] if i+1<len(rm) else end
        if t-s<3:continue
        n=int(min(t-s,40)*sr);y=a[int(s*sr):int(s*sr)+n]
        for q0,q1 in say:y[max(0,int((q0-s)*sr)):max(0,int((q1-s)*sr))]=0
        m=y.mean(1);k=2048;fr=np.lib.stride_tricks.sliding_window_view(m,k)[::1024]*np.hanning(k);P=(abs(np.fft.rfft(fr))**2)+1e-9;hz=np.fft.rfftfreq(k,1/sr);B=np.stack([P[:,(hz>=p)&(hz<q)].sum(1)+1e-9 for p,q in zip(edges,edges[1:])],1);db=10*np.log10(B);tot=10*np.log10(B.sum(1))
        fall=[];
        for j in np.where((tot[1:-24]>tot[:-25]+6))[0]: # how fast it dies away after something sudden
            seg=tot[j+1:j+24];fall.append(np.polyfit(np.arange(len(seg))*1024/sr,seg,1)[0])
        ww=np.corrcoef(y[:,0],y[:,1])[0,1]
        q=f"{f.stem}.{x['room']}";v=np.concatenate([np.median(db,0)-np.median(db),(np.percentile(db,95,0)-np.median(db,0))*.5,[np.median(tot)*.8,(np.median(fall) if fall else -60)*.25,ww*10]])
        if q not in F or F[q][1]<n:F[q]=(v,n,x['rev'])
names=list(F);X=np.array([F[n][0] for n in names]);d=np.sqrt(((X[:,None]-X[None])**2).mean(2));np.fill_diagonal(d,99)
print('\nclosest pairs');
for i in np.argsort(d,axis=None)[::2][:14]:p,q=divmod(i,len(names));print(f"{d[p,q]:5.1f}  {names[p]} ({F[names[p]][2]})  {names[q]} ({F[names[q]][2]})")
print('middle distance',round(float(np.median(d)),1))
