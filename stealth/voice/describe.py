"""Pitch, pace, brightness and pauses of audition takes, to compare them with each character's description.

  python stealth/voice/describe.py AUDITION_FOLDER"""
import json,sys
from pathlib import Path
import numpy as np
from scipy.io.wavfile import read
from scipy.signal import resample_poly
D=Path(sys.argv[1]);T=json.loads((D/'takes.json').read_text());H=json.loads((D/'heard.json').read_text()) if (D/'heard.json').exists() else {}
print('take wrong secs words/s pitch(10-50-90%) voiced% centroid pauses>.3 noise dB')
for k,t in T.items():
    r,a=read(D/f'{k}.wav');x=resample_poly(a/32768,16000,r);w,h=640,160
    F=np.lib.stride_tricks.sliding_window_view(np.pad(x,(0,w)),w)[::h];e=np.sqrt((F**2).mean(1));on=e>e.max()*.04
    f0=[]
    for f in F[on]:
        f=(f-f.mean())*np.hanning(w);c=np.fft.irfft(abs(np.fft.rfft(f,2*w))**2)[:w];c=c/(c[0]+1e-12)
        i=40+np.argmax(c[40:267])
        if c[i]>.45:f0.append(16000/i)
    S=abs(np.fft.rfft(F[on]*np.hanning(w)));q=np.fft.rfftfreq(w,1/16000);cen=np.median((S*q).sum(1)/S.sum(1))
    idx=np.where(on)[0];gaps=np.diff(idx)*h/16000;p=np.percentile(f0,[10,50,90]) if f0 else [0]*3
    span=(idx[-1]-idx[0])*h/16000
    print(k,H.get(k,{}).get('wrong','?'),t['seconds'],round(len(t['text'].split())/span,2),'-'.join(str(int(v)) for v in p),int(100*len(f0)/on.sum()),int(cen),[round(float(g),2) for g in gaps if g>.3],int(20*np.log10(np.percentile(e,3)/e.max()+1e-6)))
