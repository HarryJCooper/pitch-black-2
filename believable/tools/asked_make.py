"""Two people asleep, a calm dog, and something rubbing right against the ear."""
import json,numpy as np,soundfile as sf,librosa
from scipy.signal import butter,sosfiltfilt,stft,istft
from scipy.ndimage import uniform_filter
import shots_make as S
from bellcheck import load
R=48000;o=json.load(open('new/final/more.json'))
def put(n,x,i,d,hp=70):
    x=sosfiltfilt(butter(2,hp/(R/2),'high',output='sos'),x);sf.write(f'new/final/{n}.wav',(x/abs(x).max()*.7).astype('float32'),R,subtype='PCM_24');o[n]=dict(id=i,edit=d,secs=round(len(x)/R,1));print(n,round(len(x)/R,1),end='; ')
def quiet(x,most=12):                          # turns hiss down in each band by up to `most` dB, never up
    f,t,Z=stft(x,R,nperseg=2048,noverlap=1536);E=uniform_filter(abs(Z)**2,(5,7));N=np.quantile(E,.12,axis=1,keepdims=True)*1.6;G=np.sqrt(np.maximum(1-N/np.maximum(E,1e-20),10**(-most/10)));return istft(Z*uniform_filter(G,(3,5)),R,nperseg=2048,noverlap=1536)[1][:len(x)]
def low(x,a,b):                                 # quietest moment between a and b seconds: the pause between breaths
    e=np.convolve(sosfiltfilt(butter(4,150/(R/2),'high',output='sos'),x)**2,np.ones(4800)/4800,'same');return a*R+int(e[int(a*R):int(b*R)].argmin())
for n,i,a,b,d in(('sleeper0',207116,(3.6,4.8),(23,25),'A man in deep sleep'),('sleeper1',554074,(2.9,4.4),(14.5,17),'Somebody asleep')):
    x=quiet(load(f'big/a/{i}'));p,q=int(low(x,*a)),int(low(x,*b));f=int(.12*R);t=np.linspace(0,np.pi/2,f);z=x[p:q].copy();z[:f]=z[:f]*np.sin(t)+x[q:q+f]*np.cos(t);put(n,z,i,d+', whole breaths, hiss turned down, joined end to end')
def bit(i,a,L,most=8):
    x=load(f'big/a/{i}');y=x[max(0,int((a-.03)*R)):int((a+L+.12)*R)].copy();y[:960]*=np.linspace(0,1,960);m=min(5000,len(y)//4);y[-m:]*=np.linspace(1,0,m);return quiet(y,most) if most else y
for n in [q for q in o if q.startswith(('old_dog','ear_rub'))]:o.pop(n)
for k,(i,a,L,d) in enumerate(((420200,1.7,4.0,'Deep breaths of a dog'),(547563,15.6,3.6,'A dog breathing and sniffing about'),(528938,.5,1.1,'A dog sniffing'),(134820,.1,4.4,'A dog groaning, sniffing and breathing'),(134820,45.6,1.8,'A dog grumbling, low'))):
    put(f'old_dog{k}',librosa.resample(bit(i,a,L),orig_sr=R,target_sr=int(R/.87)),i,d+', slowed to 0.87 for a bigger dog')
put('ear_rub0',S.events(load('big/a/623010'),.3,.35,2.5)[0]['y'],623010,'Something touching a microphone, trimmed',40)
x=load('big/a/352415');e=np.convolve(x**2,np.ones(R)/R,'valid');put('ear_rub1',bit(352415,int(e.argmax())/R,1.0,0),352415,'A microphone scratched with nails, about a second',40)
json.dump(o,open('new/final/more.json','w'),indent=1)
