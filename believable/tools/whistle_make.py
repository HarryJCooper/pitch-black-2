"""Cuts each real whistler into phrases. One person per guard. Rumble under the whistle goes; the breath stays."""
import numpy as np,soundfile as sf,json,sys,os
from scipy.signal import butter,sosfiltfilt
from bellcheck import load
R=48000;os.makedirs('new/wh',exist_ok=True);out=[]
def dry(x):                                     # how fast the sound dies after each note stops: seconds to fall 20 dB, middle value
    e=np.sqrt(np.convolve(x**2,np.ones(240)/240,'same'))[::120];d=20*np.log10(e+1e-7);v=[];top=d.max()
    i=2
    while i<len(d)-120:
        if d[i]>top-14 and d[i+1:i+9].max()<d[i]-4:
            k=np.flatnonzero(d[i:i+120]<d[i]-20)
            if len(k):v.append(k[0]/400)
            i+=40
        i+=1
    return (np.median(v) if v else np.nan),len(v)
for i in sys.argv[1:]:
    x=load(f'big/a/{i}');x=sosfiltfilt(butter(4,420/(R/2),'high',output='sos'),x);e=np.sqrt(np.convolve(x**2,np.ones(480)/480,'same'))[::240]+1e-7;d=20*np.log10(e);fl=np.percentile(d,6);pk=np.percentile(d,99.5)
    on=np.flatnonzero(d>max(pk-32,fl+8));P=[]
    if len(on):
        for s in np.split(on,np.flatnonzero(np.diff(on)>64)+1):
            L=(s[-1]-s[0])/200
            if L>.7:P.append((s[0]/200,round(L,1)))
    t,n=dry(x);print(i,f'floor {fl-pk:.0f} dB, falls 20 dB in {t*1000:.0f} ms ({n}), phrases',P)
