import sys,json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt
s=butter(4,[700,7000],'bp',fs=48000,output='sos')
T={}
for k in sys.argv[1:]:
    x,sr=sf.read(f'{k}.wav',dtype='float32')
    for p in json.load(open(f'{k}.places.json')):
        y=sosfilt(s,x[int(p['start']*sr):int(p['end']*sr)],axis=0);e=(y**2).sum(1);n=480;e=e[:len(e)//n*n].reshape(-1,n).mean(1);L=10*np.log10(e+1e-10)
        # hit: loudest 30 ms against the 150 ms before it
        J=[];i=16
        while i<len(L)-6:
            before=10*np.log10(np.mean(10**(L[i-15:i]/10)));j=L[i:i+3].max()-before
            if j>8 and L[i:i+3].max()>-52:J.append(j);i+=20
            else:i+=1
        T.setdefault(p['name'],{})[k]=(round(float(np.median(J)),1),round(len(J)/(p['end']-p['start'])*60),round(float(np.median(L)),1))
for n,v in T.items():print(n[:22].ljust(23),v)
