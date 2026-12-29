import sys,numpy as np,librosa,json,tunes
from bellcheck import load
for i in sys.argv[1:]:
    y=librosa.resample(load(f'big/a/{i}')[:48000*30],orig_sr=48000,target_sr=16000);f,v,_=librosa.pyin(y,fmin=70,fmax=700,sr=16000,frame_length=2048,hop_length=320,switch_prob=.02);S=librosa.feature.rms(y=y,frame_length=1024,hop_length=320)[0][:len(f)];m=np.where(v&(S>S.max()*.06),69+12*np.log2(f/440),np.nan);o=[];c=[]
    for k,q in enumerate(np.r_[m,np.nan]):
        if c and (np.isnan(q) or abs(q-np.median(c[-8:]))>.6):
            if len(c)>=5:o.append((float(np.median(c)),len(c)/50,(k-len(c))/50))
            c=[]
        if not np.isnan(q):c.append(q)
    p=np.array([a for a,_,_ in o]);print(i,'middle pitch',round(float(np.nanmedian(f[v]))),'Hz',[(round(a-p[0]),l,t) for a,l,t in o][:40]);
    if len(p)>4:print('   nearest',sorted((round(tunes.cost(p[:14]-p[0],t),2),n) for n,t in tunes.T.items())[:3])
