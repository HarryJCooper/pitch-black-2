import sys;sys.path.insert(0,'.')
import numpy as np,clap
from embed import door
from bellcheck import load
from scipy.signal import stft
T=np.array(clap.text([f'The sound of {q}.' for q in ['radio static and tuning noise between stations','a man speaking','a woman speaking','music','a person singing']]))
for i in ['552160','583364','583363','353307','181151']:
    x=load('big/a/'+i)[:48000*70];k=int(1.3*48000);c=[]
    for a in range(0,len(x)-k,24000):
        s=x[a:a+k];f,t,Z=stft(s,48000,nperseg=2048);A=abs(Z)+1e-6;cen=(A*f[:,None]).sum(0)/A.sum(0);c.append((np.std(cen),a))
    c=sorted(c,reverse=True)[:12];S=clap.audio([door(np.tile(x[a:a+k],3)) for _,a in c])@T.T
    print(i,[(round(a/48000,1),int(v),float(round(s[0],2)),float(round(s[1:].max(),2))) for (v,a),s in zip(c,S)])
