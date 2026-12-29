import numpy as np,soundfile as sf,glob,subprocess
from bellcheck import load
import walkie
R=48000;o='ours/follow/';n='new/final/';Z=lambda s:np.zeros(int(s*R))
def eq(y,t=.06):
    e=np.sqrt(np.convolve(y**2,np.ones(4800)/4800,'same'));y=y*t/np.percentile(e,95);return y
def seq(fs,gap):return np.concatenate([np.r_[load(f),Z(gap)] for f in fs])
def walk(fs,every=.64):
    L=int((len(fs)*every+.6)*R);y=np.zeros(L);rng=np.random.default_rng(1)
    for k,f in enumerate(fs):x=load(f);a=int((k*every+rng.uniform(-.015,.015)+.03)*R);y[a:a+len(x)]+=x[:L-a]
    return y
v=np.r_[load('/home/user/pb-stealth/stealth/voice/ready/e_d1.flac'),Z(.5),load('/home/user/pb-stealth/stealth/voice/ready/e_d2.flac')]
P=[('whistling before',seq([o+'wha0.wav',o+'whb0.wav'],.6)),('whistling after',seq([n+'whistle_a0.wav',n+'whistle_b1.wav',n+'whistle_c0.wav',n+'whistle_d1.wav'],.6)),
('walkie before',seq([o+'radio_open.wav',o+'chatter1.wav',o+'chatter3.wav',o+'radio_cut.wav'],.05)),('walkie after',np.r_[walkie.C[0]*.25,Z(.15),walkie.voice(v)/6,Z(.1),walkie.C[4]*.12]),
('you, then a guard, before',np.r_[eq(walk([o+f'st_stone{k}.wav' for k in range(7)])),Z(.5),eq(walk([o+f'boot{k}.wav' for k in range(7)]))]),('you, then a guard, after',np.r_[eq(walk([n+f'you_stone{k}.wav' for k in range(7)])),Z(.5),eq(walk([n+f'guard_leather{k}.wav' for k in range(7)]))]),
('keys before',seq([o+f'warden_keys{k}.wav' for k in range(3)],.3)),('keys after',seq([n+'keys_jangle1.wav',n+'keys_jangle2.wav'],.3))]
y=[];t=0
for k,(a,x) in enumerate(P):
    x=eq(x);print(f'{t/R:.1f}s {a} ({len(x)/R:.1f})');x=np.r_[x,Z(1. if k%2==0 else 2.)];y.append(x);t+=len(x)
y=np.concatenate(y);print(abs(y).max());y=np.tanh(y/max(.9,abs(y).max())*.95) if abs(y).max()>.9 else y;sf.write('/tmp/d2.wav',y,R)
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/d2.wav','-c:a','aac','-b:a','160k','-movflags','+faststart','/tmp/d2.m4a'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/d2.wav','-lavfi','showspectrumpic=s=1500x450:legend=0:stop=8000:drange=80','/tmp/d2.png'],check=True)
