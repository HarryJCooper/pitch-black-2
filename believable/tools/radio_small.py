import sys;sys.path.insert(0,'.')
import numpy as np,soundfile as sf
from bellcheck import load
from scipy.signal import butter,sosfiltfilt,stft
S=48000
def rms(x):return np.sqrt((x**2).mean()+1e-12)
def out(n,x,fi=.004,fo=.03,lv=None,pk=None):
    x=sosfiltfilt(butter(2,70,'high',fs=S,output='sos'),x).copy();a=int(fi*S);b=int(fo*S);x[:a]*=np.linspace(0,1,a);x[-b:]*=np.linspace(1,0,b)
    x*=(10**(lv/20)/rms(x)) if lv else pk/abs(x).max();m=abs(x).max()
    if m>.95:x*=.95/m
    sf.write(f'rad/final/{n}.flac',x,S,subtype='PCM_16');print(n,round(len(x)/S,2),round(20*np.log10(rms(x))),round(abs(x).max(),2))
x=load('big/a/110739');s=x[int(1*S):int(9.6*S)];k=int(.6*S);w=np.sin(np.linspace(0,np.pi/2,k));L=s[:-k].copy();L[:k]=L[:k]*w+s[-k:]*w[::-1];L*=10**(-21/20)/rms(L)
sf.write('rad/final/rad_static.flac',np.clip(L,-.98,.98),S,subtype='PCM_16');e=[20*np.log10(rms(L[i:i+S//4])) for i in range(0,len(L)-S//4,S//4)];print('static',len(L)/S,'swing dB',round(max(e)-min(e),1),abs(L).max().round(2))
for n,i,a,d in(('rad_dial0','552160',15.25,1.25),('rad_dial1','583364',15.0,1.4),('rad_dial2','353307',.15,1.2)):out(n,load('big/a/'+i)[int(a*S):int((a+d)*S)],lv=-20)
for n,i,a,d in(('rad_switch_on','369964',.78,.4),('rad_switch_off','369964',1.88,.4)):
    out(n,load('big/a/'+i)[int(a*S):int((a+d)*S)],pk=.7)
import glob
for g in sorted(glob.glob('rad/final/rad_*[a-z].flac')):
    z,_=sf.read(g)
    if len(z)<20*S:continue
    d=abs(np.diff(np.r_[z[-2000:],z[:2000]],n=2));D=abs(np.diff(z,n=2));print(g[10:-5],'corner at the join, percentile',round((D<d[1990:2010].max()).mean()*100,2))
