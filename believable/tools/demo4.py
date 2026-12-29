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
def cut(f,s):
    x=load(f)[:int(s*R)].copy();m=R//2;x[-m:]*=np.linspace(1,0,m);return x
P=[('pipe before',seq([o+'bolt_strike0.wav' if os.path.exists(o+'bolt_strike0.wav') else 'ours/hush/bolt_strike0.wav',e+'ns_survey_knock0.wav',e+'ns_survey_knock1.wav'],.35)),('pipe after',seq([n+f'pipe_tap{k}.wav' for k in(2,3,5,7,6)],.12)),
('rain before',cut(o+'drizzle.wav',5)),('rain after',cut(n+'rain_street.wav',5)),
('wind before',cut(o+'gust.wav',6)),('wind after',cut(n+'gust.wav',6)),
('rubble before',cut(o+'settle.wav',6)),('rubble after',seq([n+'rocks_fall0.wav',n+'brick_tumble0.wav',n+'stone_debris1.wav',n+'bricks_fall.wav'],.4))]
y=[];t=0
for k,(a,x) in enumerate(P):
    x=eq(x);print(f'{t/R:.1f}s {a} ({len(x)/R:.1f})');x=np.r_[x,Z(1. if k%2==0 else 2.)];y.append(x);t+=len(x)
y=np.concatenate(y);print(abs(y).max());y=np.tanh(y/max(.9,abs(y).max())*.95) if abs(y).max()>.9 else y;sf.write('/tmp/d4.wav',y,R)
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/d4.wav','-c:a','aac','-b:a','160k','-movflags','+faststart','/tmp/d4.m4a'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/d4.wav','-lavfi','showspectrumpic=s=1500x450:legend=0:stop=8000:drange=80','/tmp/d4.png'],check=True)
