"""Find every separate strike in a bell recording and say how clean it is."""
import sys,numpy as np
from bellcheck import load
R=48000
def strikes(x):
    from scipy.signal import butter,sosfilt
    h=sosfilt(butter(4,800/(R/2),'high',output='sos'),x);e=np.sqrt(np.convolve(h**2,np.ones(480)/480,'same'))[::240];d=20*np.log10(e+1e-7)
    r=np.array([d[i:i+6].max()-np.median(d[max(0,i-40):i-2]) if i>42 else 0 for i in range(len(d))]);on=[]
    for i in np.argsort(-r):
        if r[i]<6 or d[i:i+8].max()<d.max()-20:break
        if all(abs(i-j)>120 for j in on):on.append(i)
    return sorted(on),d,r
if __name__=='__main__':
    for f in sys.argv[1:]:
        x=load(f'real/{f}.wav');on,d,r=strikes(x);floor=np.percentile(d,3)
        print(f,round(len(x)/R,1),'s; quiet floor',round(floor-d.max()),'dB; strikes at',[(round(i*240/R,2),round(float(d[i:i+8].max()-d.max()),1),round(float(r[i]))) for i in on][:16],'peak',round(float(abs(x).max()),2))
