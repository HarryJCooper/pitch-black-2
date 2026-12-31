"""Echoes of the first 50 ms against the direct sound, by band: ours less real, dB.   python3 real/early-tilt.py PAIRS.json RUN [RUN2 ...]
A RUN is a folder reverb.py wrote with the same PAIRS. Loudspeakers throw treble forwards, so rooms recorded with one read too high at 2 and 4 kHz, by the same amount for every engine: compare engines, and give all-round sources most weight."""
import sys,json,os,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt,resample_poly
SR=48000;F=[500,1000,2000,4000,8000];S=[butter(3,[f/2**.5,min(f*2**.5,23000)],'band',fs=SR,output='sos') for f in F]
def early(f):
    x,sr=sf.read(f);x=x if x.ndim==2 else x[:,None];x=resample_poly(x,SR,sr) if sr!=SR else x
    e=(x**2).sum(1);i=int(np.argmax(e>e.max()*.1));o=[]
    for s in S:
        y=(sosfiltfilt(s,x[:i+4800],axis=0)**2).sum(1);d=y[max(0,i-48):i+130].sum();o.append(10*np.log10(y[i+130:i+2400].sum()/d+1e-9))
    return o
J=json.load(open(sys.argv[1]));base=os.path.dirname(sys.argv[1]);real={n:np.array([early(os.path.join(base,s['file'])) for s in r['spots']]) for n,r in J.items()}
print('ours less real at',*F,'Hz, middle of the rooms, all-round sources / loudspeakers')
for R in sys.argv[2:]:
    D={n:np.median(np.array([early(f'{R}/w/{n}~{i}.wav') for i in range(len(r['spots']))])-real[n],0) for n,r in J.items()}
    for k,w in((True,'all-round'),(False,'loudspeaker')):
        v=[D[n] for n in J if bool(J[n].get('omni'))==k]
        if v:print(f'{R:14s}{w:12s}{len(v):2d} rooms ',' '.join(f'{a:+5.1f}' for a in np.median(v,0)),'  middle size of error',' '.join(f'{a:4.1f}' for a in np.median(np.abs(v),0)))
