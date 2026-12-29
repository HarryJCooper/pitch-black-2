import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
from bellcheck import load
R=48000
W={'a':[(457967,.155,4.3),(457967,4.81,2.1),(457967,8.73,3.5),(457967,12.85,3.1),(457967,16.785,1.3)],
'b':[(369296,3.635,2.8),(369296,7.23,2.6),(369296,12.05,3.2),(369296,16.04,1.6)],
'c':[(561051,.05,3.3),(561051,4.15,2.5),(561051,7.8,2.1),(561051,11.81,1.7)],
'd':[(532754,.45,1.2),(532754,2.09,3.4),(532754,6.025,1.8)],
'e':[(594635,.81,3.4),(594635,5.14,3.1)],
'f':[(390865,1.54,2.3),(390810,.785,1.1),(390810,2.22,1.9)]}
o={}
for w,ps in W.items():
    X={i:sosfiltfilt(butter(4,420/(R/2),'high',output='sos'),load(f'big/a/{i}')) for i in {p[0] for p in ps}};ys=[]
    for i,a,L in ps:
        x=X[i];s=max(0,int((a-.06)*R));e=min(len(x),int((a+L+.3)*R));y=x[s:e].copy();n=int(.02*R);y[:n]*=np.linspace(0,1,n);m=int(.2*R);y[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;ys.append(y)
        ee=20*np.log10(np.sqrt(np.convolve(y**2,np.ones(480)/480,'same'))+1e-7);k=int((L+.06)*R);j=max(0,k-9600)
        tl=ee[j:];p=np.argmax(tl);q=np.flatnonzero(tl[p:]<tl[p]-20);print(w,i,a,'last note falls 20 dB in',round(q[0]/48) if len(q) else None,'ms')
    top=max(abs(y).max() for y in ys)
    for n,(y,p) in enumerate(zip(ys,ps)):sf.write(f'new/final/whistle_{w}{n}.wav',(y/top*.6).astype(np.float32),R,subtype='PCM_24');o[f'whistle_{w}{n}']=dict(id=p[0],at=p[1],secs=len(y)/R)
json.dump(o,open('new/final/whistles.json','w'),indent=1)
