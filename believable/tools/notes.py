"""Writes out the notes somebody whistles or hums, so a known tune can be spotted."""
import sys,numpy as np,librosa
from bellcheck import load
N='C C# D D# E F F# G G# A A# B'.split()
for i in sys.argv[1:]:
    x=load(f'big/a/{i}')[:48000*32];y=librosa.resample(x,orig_sr=48000,target_sr=16000);S=abs(librosa.stft(y,n_fft=1024,hop_length=160));f=np.fft.rfftfreq(1024,1/16000);b=(f>450)&(f<4500);P=S[b];k=P.argmax(0);p=P.max(0);fr=f[b][k]
    # finer pitch
    k0=np.clip(k,1,P.shape[0]-2);a,c,d=[np.log(P[k0+o,np.arange(P.shape[1])]+1e-9) for o in(-1,0,1)];fr=fr+np.clip(.5*(a-d)/(a-2*c+d+1e-9),-1,1)*15.625
    on=p>np.percentile(p,97)*.06;m=np.where(on,69+12*np.log2(fr/440),np.nan);o=[];s=0
    for j in range(1,len(m)+1):
        if j==len(m) or np.isnan(m[j])!=np.isnan(m[s]) or abs(m[j]-np.nanmedian(m[s:j]))>.7:
            if not np.isnan(m[s]) and j-s>=7:q=int(round(np.nanmedian(m[s:j])));o.append(f'{N[q%12]}{q//12-1}:{(j-s)/100:.2f}@{s/100:.1f}')
            s=j
    print(i,' '.join(o)[:900])
