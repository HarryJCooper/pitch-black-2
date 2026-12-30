#!/usr/bin/env python3
"""Does a room in the game ring for as long as it should?   python3 soundcheck/rings.py OUT      after rings.cjs listener, or bright-probe.cjs ep2 REPO OUT '* '
Each clap's fade, 700 Hz to 2.8 kHz. CUT: it falls 12 dB or more in a tenth of a second, beyond its own pace, within the first 30 dB.
Hold the times against the engine alone in the same rooms (real/traced.py).
  python3 soundcheck/rings.py test"""
import sys,json,numpy as np
from scipy.signal import butter,sosfilt
SR=48000;S=butter(4,[700,2800],'band',fs=SR,output='sos')
def curve(x):
    y=sosfilt(S,x,axis=0)**2;e=y.sum(1);n=len(e)//480;return e[:n*480].reshape(n,480).mean(1)
def fade(x,t0):
    """energy left after each hundredth of a second (dB, 0 is all of it from 30 ms on), its slope early and late, and the biggest step down"""
    e=curve(x)[int(t0*100):];nz=np.median(e[-30:]);e=e[3:];z=np.maximum(np.cumsum(e[::-1])[::-1],1e-16);d=10*np.log10(z/z[0])
    def T(a,b):
        i=np.argmax(d<=a);j=np.argmax(d<=b);return (j-i)*.01*60/(a-b) if j>i>0 else np.nan
    m=10*np.log10(np.maximum(np.convolve(e,np.ones(5)/5,'same'),1e-16));m-=m[:5].max()
    v=[float(m[k:k+8].mean()) for k in(5,15,25,33,45,55,75,100,150,200,300)]
    drop=max((m[k-6:k-1].mean()-m[k+4:k+9].mean()-(m[k-26:k-21].mean()-m[k-16:k-11].mean() if k>28 else 0) if m[k-6:k-1].mean()>-30 else -9,k) for k in range(28,60))
    return T(-3,-20),T(-3,-40),v,float(drop[0]),drop[1]*.01+.03
if __name__=='__main__':
    if sys.argv[1]=='test':
        r=np.random.default_rng(1);bad=0
        for T in(.3,1,3,5):
            for cut in(0,1):
                n=SR*6;x=r.normal(size=(n,2))*np.exp(-np.arange(n)/SR*6.9/T)[:,None]*.1
                if cut:x[int(.4*SR):]*=.02
                x=np.r_[np.zeros((9600,2)),x];f=fade(x,.2);said=f[3]>12;want=bool(cut);ok=said==want or T<.5;bad+=not ok;print(T,'cut' if cut else 'whole',np.round(f[0],2),np.round(f[1],2),'step',round(f[3],1),'at',f[4],'ok' if ok else 'WRONG')
        sys.exit(bad)
    O=sys.argv[1]
    if not __import__('os').path.isdir(O):      # bright-probe.cjs: OUT.f32 and OUT.json
        X=np.fromfile(O+'.f32','<f4').reshape(-1,2);Q=[dict(q,title=q['name'],k='',x=X[int((q['at']-.2)*SR):int((q['at']+q['secs'])*SR)].astype(float),t=0) for q in json.load(open(O+'.json'))]
        for q in Q:q['t']=int((q['x'][:int(.8*SR)]**2).sum(1).argmax())/SR   # the click, not a louder thing later
    else:Q=json.load(open(O+'/rings.json'))
    print('place, room: rings for (T from first 17 dB, 37 dB), dB under the start at .05 .15 .25 .33 .45 .55 .75 1 1.5 2 3 s, step');rows=[]
    for q in Q:
        x=q.pop('x',None)
        if x is None:x=np.fromfile(f"{O}/{q['n']}.f32",'<f4').reshape(-1,2).astype(float)
        f=fade(x,q['t']);rows.append((f,q))
    bad=0
    for f,q in sorted(rows,key=lambda r:-np.nan_to_num(r[0][1])):
        c=f[3]>12;bad+=c;print(('CUT ' if c else 'ok  ')+f"{q['title'][:16]:16s} {q['k'][:12]:12s} {f[0]:5.2f} {f[1]:5.2f}  "+' '.join(f'{v:4.0f}' for v in f[2])+f"  {f[3]:5.1f} at {f[4]:.2f}")
    print(len(rows),'rooms,',bad,'cut')
