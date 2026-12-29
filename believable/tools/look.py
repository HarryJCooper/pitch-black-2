"""One line per recording: length, true bandwidth, noise floor, clipping, what it sounds like."""
import sys,io,numpy as np,soundfile as sf,glob,pickle,clap,json
from embed import door
from bellcheck import load
D=pickle.load(open('big/ix.pkl','rb'));Q=sys.argv[1].split('|');ids=sys.argv[2:]
T=np.array(clap.text(Q));xs=[]
for i in ids:
    x=load(f'big/a/{i}');sr=sf.info(f'big/a/{i}').samplerate;xs.append((i,x,sr))
X=clap.audio([door(x) for _,x,_ in xs]);S=X@T.T
for (i,x,sr),s in zip(xs,S):
    e=20*np.log10(np.sqrt(np.convolve(x**2,np.ones(2400)/2400,'same'))[::1200]+1e-7);F=abs(np.fft.rfft(x*np.hanning(len(x))))**2;f=np.fft.rfftfreq(len(x),1/48000);c=np.cumsum(F)/F.sum()
    print(i,D[int(i)][1][:30],'|',D[int(i)][2],f'{len(x)/48000:.1f}s sr{sr//1000} snr{np.percentile(e,97)-np.percentile(e,4):.0f} clip{100*np.mean(abs(x)>.985):.2f} f50={f[np.searchsorted(c,.5)]:.0f}',np.round(s,2))
