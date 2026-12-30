"""Two recordings by bright-probe.cjs against each other: your own step, the first 80 ms after it and the ring, dB.   python3 probe-against.py OUT OUT2"""
import json,sys,numpy as np
from scipy.signal import butter,sosfiltfilt
SR=48000;S=butter(3,[350,2800],'band',fs=SR,output='sos')
def L(b):
    X=np.fromfile(b+'.f32','<f4').reshape(-1,2).astype(float);o={}
    for q in json.load(open(b+'.json')):
        a=int((q['at']-.15)*SR);e=(sosfiltfilt(S,X[a:a+7*SR],axis=0)**2).sum(1);i=int(e[:26000].argmax());o[q['name']]=[10*np.log10(v+1e-12) for v in(e[max(0,i-240):i+240].sum(),e[i+240:i+3840].sum(),e[i+3840:i+3840+96000].sum())]
    return o
a,b=map(L,sys.argv[1:3])
for k in a:print(k.ljust(26),'step, first 80 ms, ring:',np.round(np.array(b[k])-a[k],1),'  room over step now %.1f was %.1f'%tuple(10*np.log10(sum(10**(v/10) for v in q[k][1:]))-q[k][0] for q in(b,a)))
