"""Boom, drone or jumps in the bass: two recordings of the same chapters, chapter by chapter.
   python3 soundcheck/low.py FOLDER [OLDER_FOLDER]      episode 2 (N.pcm)
   bass: 45 to 170 Hz. usual and loud (1 in 20) level, against the middle (250 to 2000) at the same moments. drone: seconds in which one note (3 Hz wide) holds over half the bass for 2 s or more and is within 6 dB of the middle.
   jump: how often the bass changes by over 9 dB in .1 s without the middle changing too, a minute."""
import sys,numpy as np
from pathlib import Path
from scipy.signal import butter,sosfilt
from concurrent.futures import ProcessPoolExecutor
sr=48000;db=lambda x:10*np.log10(x+1e-12)
def one(f):
    x=np.fromfile(f,'<i2').reshape(-1,2)/32768.;lo,mid=[sosfilt(butter(4,b,'band',fs=sr,output='sos'),x,axis=0) for b in((45,170),(250,2000))];n=len(x)//4800;E=lambda y:db((y[:n*4800].reshape(n,-1)**2).mean(1)*1);l,m=E(lo),E(mid)
    d=abs(np.diff(l));j=((d>9)&(abs(np.diff(m))<4)&(np.maximum(l[1:],l[:-1])>-40)).sum()/(n/600)
    y=lo.mean(1);k=len(y)//12000;w=16384;drone=0;run=0;was=None;notes={}
    for i in range(k-1):
        s=y[i*12000:i*12000+w]
        if len(s)<w:break
        p=abs(np.fft.rfft(s*np.hanning(w)))**2;t=p.sum();b=int(p.argmax());ok=p[max(0,b-1):b+2].sum()>.5*t and l[min(n-1,int(i*2.5)):int(i*2.5)+3].mean()>m[min(n-1,int(i*2.5)):int(i*2.5)+3].mean()-6 and l[min(n-1,int(i*2.5))]>-45
        run=run+1 if ok and was is not None and abs(b-was)<2 else (1 if ok else 0);was=b
        if run>=8:drone+=.25 if run>8 else 2;notes[round(b*sr/w)]=notes.get(round(b*sr/w),0)+1
    return f.stem,np.median(l),np.percentile(l,95),l.max(),np.median(l-m),j,drone,max(notes,key=notes.get) if notes else 0
if __name__=='__main__':
    R=[]
    for d in sys.argv[1:3]:
        F=[f for f in sorted(Path(d).glob('*.pcm'),key=lambda f:int(f.stem) if f.stem.isdigit() else 99) if f.stat().st_size>1e6]
        with ProcessPoolExecutor(3) as P:R.append({r[0]:r[1:] for r in P.map(one,F)})
    print('chapter  usual  loud  loudest  against middle  jumps a minute  drone s (note Hz)')
    for k,v in R[0].items():
        s=lambda v:f'{v[0]:6.1f} {v[1]:6.1f} {v[2]:6.1f} {v[3]:7.1f} {v[4]:6.1f} {v[5]:6.1f} ({v[6]})';print(f'{k:>4s} ',s(v),' | older',s(R[1][k]) if len(R)>1 and k in R[1] else '')
