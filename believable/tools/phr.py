"""Notes of each finished phrase: pitch steps in semitones and note lengths, for comparing with known tunes."""
import sys,glob,numpy as np,librosa,json
from bellcheck import load
N='C C# D D# E F F# G G# A A# B'.split();out={}
for fn in sorted(glob.glob('new/final/whistle_*.wav')):
    y=librosa.resample(load(fn),orig_sr=48000,target_sr=16000);f0,v,p=librosa.pyin(y,fmin=450,fmax=3500,sr=16000,frame_length=1024,hop_length=160,switch_prob=.02);S=librosa.feature.rms(y=y,frame_length=512,hop_length=160)[0][:len(f0)]
    m=np.where(v&(S>S.max()*.06),69+12*np.log2(f0/440),np.nan);o=[];cur=[]
    for k,q in enumerate(m):
        if cur and (np.isnan(q) or abs(q-np.median(cur[-12:]))>.6):
            if len(cur)>=6:o.append((np.median(cur),len(cur)/100,(k-len(cur))/100))
            cur=[]
        if not np.isnan(q):cur.append(q)
    if len(cur)>=6:o.append((np.median(cur),len(cur)/100,(len(m)-len(cur))/100))
    # join a slide back onto the same note
    z=[]
    for a in o:
        if z and abs(z[-1][0]-a[0])<.6 and a[2]-(z[-1][2]+z[-1][1])<.05:z[-1]=(z[-1][0],a[2]+a[1]-z[-1][2],z[-1][2])
        else:z.append(a)
    n=fn[18:-4];out[n]=[(round(float(a),2),b,c) for a,b,c in z];b=z[0][0] if z else 0
    print(n,len(z),'notes:',' '.join(f'{N[int(round(a))%12]}{int(round(a))//12-1}({l:.2f})' for a,l,_ in z),'| from first:',[round(float(a-b),1) for a,_,_ in z])
json.dump(out,open('new/final/notes.json','w'))
