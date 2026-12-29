import numpy as np,soundfile as sf,glob,subprocess
from bellcheck import load
R=48000;o='ours/follow/';n='new/final/';Z=lambda s:np.zeros(int(s*R))
def eq(y,t=.06):
    e=np.sqrt(np.convolve(y**2,np.ones(4800)/4800,'same'));y=y*t/np.percentile(e,95);return y
def seq(fs,gap):return np.concatenate([np.r_[load(f),Z(gap)] for f in fs])
def walk(fs,every=.64):
    L=int((len(fs)*every+.6)*R);y=np.zeros(L);rng=np.random.default_rng(1)
    for k,f in enumerate(fs):x=load(f);a=int((k*every+rng.uniform(-.015,.015)+.03)*R);y[a:a+len(x)]+=x[:L-a]
    return y
e='ours/ep2/';import os
q=lambda *n:[x for x in n if os.path.exists(x) or print('no',x)]
P=[('whistling before',seq([o+'wha0.wav'],.4)),('whistling after',seq([n+'whistle_g2.wav',n+'whistle_h1.wav',n+'whistle_f3.wav'],.7)),
('doors before',seq(q(o+'lesson_door.wav',e+'door_var1.wav',e+'doorc_var1.wav'),.4)),('doors after',seq([n+'door_church1.wav',n+'door_prison1.wav',n+'door_shut0.wav'],.4)),
('hatch before',seq(q(o+'ep_hatch.wav',e+'ep_hatch_var1.wav'),.4)),('hatch after',seq([n+'hatch_metal1.wav',n+'lock_key.wav',n+'hatch_metal0.wav'],.4)),
('chain before',seq([o+'chain.wav'],.3)),('chain after',seq([n+'chain_handle0.wav',n+'chain_drag0.wav'],.4))]
y=[];t=0
for k,(a,x) in enumerate(P):
    x=eq(x);print(f'{t/R:.1f}s {a} ({len(x)/R:.1f})');x=np.r_[x,Z(1. if k%2==0 else 2.)];y.append(x);t+=len(x)
y=np.concatenate(y);print(abs(y).max());y=np.tanh(y/max(.9,abs(y).max())*.95) if abs(y).max()>.9 else y;sf.write('/tmp/d3.wav',y,R)
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/d3.wav','-c:a','aac','-b:a','160k','-movflags','+faststart','/tmp/d3.m4a'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/d3.wav','-lavfi','showspectrumpic=s=1500x450:legend=0:stop=8000:drange=80','/tmp/d3.png'],check=True)
