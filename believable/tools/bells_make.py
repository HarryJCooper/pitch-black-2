"""The new bells. Each is a real bell struck once and left alone until it dies, from CC0 recordings; only birds, wind and hiss are taken out."""
import numpy as np,soundfile as sf,os,sys
from scipy.signal import butter,sosfilt
from bellcheck import load
from clean import strike,R
os.makedirs('new/final',exist_ok=True)
def hp(x,f):return sosfilt(butter(2,f/(R/2),'high',output='sos'),x)
def put(n,y,top=.7):y=y/abs(y).max()*top;sf.write(f'new/final/{n}.wav',y.astype(np.float32),R,subtype='PCM_24');print(n,round(len(y)/R,1),'s')
x=hp(load('real/329324.wav'),120)                       # Coupiac, France: a funeral toll on three bells, seven seconds apart. Slowed to .6, which is what a bell 1.7 times as big would do.
for n,a,b in(('bell0',14.71,21.75),('bell1',7.58,14.69),('bell2',.53,7.56)):put(n,strike(x,a,b,.6))
# Sorana, Italy: seven strikes of one bell in one take, then left to die. For ringing that covers you: start it n strikes from the end and let it run.
x=hp(load('real/56926.wav'),150);y=strike(x,8.55,26.6,.7,rise=90);put('bell_run',y)
