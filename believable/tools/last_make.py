"""The last few: taps on a real radiator, a real siren, wind in a real wire fence, trains, coins, a desk bell, cloth."""
import json,sys,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
from bellcheck import load
R=48000;o=json.load(open('new/final/more.json'))
def put(n,x,i,d,hp=50):
    x=sosfiltfilt(butter(2,hp/(R/2),'high',output='sos'),x);sf.write(f'new/final/{n}.wav',(x/abs(x).max()*.7).astype('float32'),R,subtype='PCM_24');o[n]=dict(id=i,edit=d,secs=round(len(x)/R,1));print(n,round(len(x)/R,1),end='; ')
x=load('big/a/104370');h=sosfiltfilt(butter(2,300/(R/2),'high',output='sos'),x);e=20*np.log10(np.sqrt(np.convolve(h**2,np.ones(240)/240,'same'))[::120]+1e-6);r=np.array([e[k:k+6].max()-np.median(e[max(0,k-24):max(1,k-2)]) if k>24 else 0 for k in range(len(e))]);on=[]
for k in np.argsort(-r):
    if r[k]<9:break
    if all(abs(k-j)>60 for j in on):on.append(int(k))
on=sorted(on);print('taps at',[round(k/400,2) for k in on]);c=0
for a,b in zip(on,on[1:]+[len(e)]):
    y=x[a*120-240:min(len(x),b*120-480,a*120+int(1.6*R))].copy()
    if len(y)<.32*R:continue
    y[:120]*=np.linspace(0,1,120);m=len(y)//3;y[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;put(f'pipe_tap{c}',y,104370,'One tap on a metal radiator, trimmed');c+=1
S=lambda f:sf.read(f'new/shot/{f}.wav')[0]
for k in range(3):put(f'siren{k}',S(f'siren_22370_{k}'),22370,'One rise and fall of a Swedish civil defence siren, trimmed',120)
put('train_pass0',S('train_380679_0'),380679,'A train passing close, trimmed',30);put('train_pass1',S('train_482197_0'),482197,'A train passing, trimmed',30)
for n,f in(('coin_wood','coins_235481_0'),('coin_metal','coins_91481_0'),('coins_drop','coins_485752_0'),('coin_pouch','coins_575580_0'),('desk_bell','smallbell_532751_0')):put(n,S(f),int(f.split('_')[1]),'One event, trimmed')
for k in range(4):put(f'desk_bell_angry{k}',S(f'smallbell_325193_{k}'),325193,'One burst, trimmed')
for k in range(5):put(f'cloth_move{k}',S(f'cloth_584888_{k}'),584888,'One movement, trimmed',90)
for k in range(5):put(f'jacket{k}',S(f'cloth_188222_{k}'),188222,'One movement, trimmed',90)
import loops_make as L
L.path=lambda i:f'big/a/{i}'
for n,i in(('wire_howl0','147777'),('wire_howl1','138158')):
    q=L.cuts(i,14)
    if q:q=q[0];z=L.join(q[5],14,60);put(n,z,int(i),f'14 seconds from {q[4]/R:.0f} s, joined end to end',60);print('swing',round(q[1],1))
json.dump(o,open('new/final/more.json','w'),indent=1)
