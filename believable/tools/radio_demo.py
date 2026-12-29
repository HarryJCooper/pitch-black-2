import sys;sys.path.insert(0,'rad')
import numpy as np,soundfile as sf,subprocess
import radio_radio as R;S=R.SR=48000
rd=lambda n:sf.read(f'rad/final/{n}.flac')[0]
def sp(x):y=R.peak(R.peak(R.bp(x,260,5200),1100,4,1.4),2700,4,1.6);return y
o=[];t=0
def add(x):
    global t;o.append(x);t+=len(x)/S
st=sp(rd('rad_static'));st=st/R.rms(st)
add(np.r_[np.zeros(int(.3*S)),sp(rd('rad_switch_on'))]);add(st[:int(1.2*S)]*.03)
D=['rad_dial0','rad_dial1','rad_dial2'];N=['warm','warm_b','wistful','wistful_b','uneasy','uneasy_b','hopeful','hopeful_b','church','church_b']
for i,n in enumerate(N):
    x=rd('rad_'+n);a=int(4*S);F,T,_=R.make(x[a:a+int(13*S)]);k=int(.15*S);F=F[:int(12*S)].copy();F[:k]*=np.linspace(0,1,k);F[-k:]*=np.linspace(1,0,k)
    print(i+1,n,f'{int(t//60)}:{int(t%60):02d}');add(F)
    d=sp(rd(D[i%3]));add(d/R.rms(d)*.045)
x=rd('rad_warm');a=int(20*S);F,T,_=R.make(x[a:a+int(17*S)]);n=len(F);g=np.interp(np.arange(n)/S,[0,4,7,11,14,17],[1,1,0,0,1,1]);print('weak',f'{int(t//60)}:{int(t%60):02d}');add(F*np.sqrt(g)+T*np.sqrt(1-g));add(sp(rd('rad_switch_off')))
z=np.concatenate(o);z*=.85/abs(z).max();sf.write('/tmp/rad.wav',z,S);print(len(z)/S)
p='radio music choices.m4a';subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/rad.wav','-af','loudnorm=I=-18:TP=-1.5','-ar','48000','-c:a','aac','-b:a','128k',p],check=True)
