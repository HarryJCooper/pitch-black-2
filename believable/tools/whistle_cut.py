import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
from bellcheck import load
R=48000
# Only people who say on the recording's own page that they were whistling at random. Letters a to e were dropped: nothing on their pages rules out a known song.
W={'f':[(390865,1.54,2.3),(390810,.785,1.1),(390810,2.22,1.9),(390815,.915,2.6),(390816,.1,3.0)],
'g':[(98195,2.405,3.7),(98195,6.8,4.1),(98195,11.755,3.4),(98195,16.005,4.9),(98195,23.655,3.3),(98195,27.875,1.1),(98195,29.95,1.2),(98195,32.14,2.4),(98195,35.425,3.0),(98195,39.595,2.5)],
'h':[(542692,.12,4.1),(542692,5.115,3.3),(542692,10.36,5.3),(542692,17.47,4.5),(542692,24.115,3.6),(542692,55.6,4.1),(542692,37.97,1.8),(542692,41.135,2.1),(542692,44.675,2.6),(542692,51.99,2.4)]}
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
