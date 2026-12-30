"""The same clap in every traced room of two or more builds: how much louder the first 80 ms and the ring after it are, 350 Hz to 2.8 kHz.
   python3 rings-against.py OUT_OF_THE_RECORDING_THE_LISTENER_HAS OUT2 [...]     folders written by rings.cjs"""
import json,sys,numpy as np
from scipy.signal import butter,sosfiltfilt
SR=48000;S=butter(3,[350,2800],'band',fs=SR,output='sos')
def L(d):
    o={}
    for q in json.load(open(d+'/rings.json')):
        if not q['spec'].get('echo'):continue
        x=np.fromfile(f"{d}/{q['n']}.f32",'<f4').reshape(-1,2).astype(float);e=(sosfiltfilt(S,x,axis=0)**2).sum(1);i=max(0,int(q['t']*SR)-2000);i+=int(e[i:i+6000].argmax());o[q['title']+'/'+q['k']]=[10*np.log10(v+1e-12) for v in(e[max(0,i-240):i+240].sum(),e[i+240:i+3840].sum(),e[i+3840:i+3840+96000].sum())]
    return o
D=[L(v) for v in sys.argv[1:]];print('first 80 ms, ring, dB, each against',sys.argv[1])
for k in D[0]:print(k[:30].ljust(30),*[str(np.round(np.array(d[k])-D[0][k],1)[1:]) for d in D[1:]])
