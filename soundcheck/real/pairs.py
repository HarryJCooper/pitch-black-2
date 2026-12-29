"""Makes the listening test "Which one is real?".   python3 real/pairs.py ENGINE_ROOT LIBRARY OLD_ROOMS WALK_OUT OUTDIR
Eight pairs. In each, the same dry sound: once in a real room, once in the engine's copy of that room (size, distance and ring given). The still rooms were
recorded from a loudspeaker, which aims its sound more than a mouth does, and some sizes had to be guessed, so how loud the room is against the voice is matched too.
Loudness and overall colour are matched, and both get the same faint hiss, so only the room itself can give it away. Run walk.py first: two pairs are its scenes."""
import sys,os,json,subprocess,random,numpy as np,soundfile as sf
from pathlib import Path
from scipy.signal import fftconvolve,firwin2,butter,sosfiltfilt
ROOT,LIB,OLD,WALK,OUT=[os.path.abspath(a) for a in sys.argv[1:6]];sys.path.insert(0,ROOT+'/realism');from measure import band,T,B,look
SR=48000;os.makedirs(OUT+'/clips',exist_ok=True);rng=np.random.default_rng(3)
IL,DE=f'{LIB}/tuning/ilmenau_turned/',OLD+'/ears_'
P=[('A small meeting room, someone facing you',IL+'Pos1_head0.flac',(4.5,7,2.8),2.5,1,0),('A small meeting room, someone with their back to you',next(str(p) for p in sorted(Path(IL).glob('*rev*_head0.flac'))),(4.5,7,2.8),2.5,0,2),
   ('A music room, close',DE+'brahmssaal_near.wav',(7.7,18.3,5.5),4.93,1,1),('A music room, from the back',DE+'brahmssaal_far.wav',(7.7,18.3,5.5),10.45,1,3),('A concert hall',DE+'concerthall_a.wav',(15,28,10),9,1,0),('A small theatre',DE+'theatre_near.wav',(14,20,8),6,1,2)]
def fit(real,ours):
    """ours gets the real one's colour in thirds of an octave, as an equaliser would do it: no more than 12 dB, and never faster than the ear's own bands"""
    n=1<<15;f=np.fft.rfftfreq(n,1/SR);S=lambda x:sum((abs(np.fft.rfft(x[i:i+n]*np.hanning(n)[:,None],axis=0))**2).sum(1) for i in range(0,len(x)-n,n//2));a,b=S(real),S(ours);c=[60*2**(k/3) for k in range(26)]
    g=[10*np.log10(a[(f>q/1.12)&(f<q*1.12)].sum()/b[(f>q/1.12)&(f<q*1.12)].sum()) for q in c];g=np.array(g);g=np.clip(g-np.median(g),-12,12);q=np.r_[0,c,SR/2]/(SR/2);h=firwin2(4095,q,10**(np.r_[g[0],g,g[-1]]/20));return np.stack([fftconvolve(ours[:,i],h,'same') for i in(0,1)],1)
def out(x,f):
    x=sosfiltfilt(butter(2,[70,14000],'band',fs=SR,output='sos'),x,axis=0);x=x/np.sqrt((x**2).mean())*10**(-24/20);h=rng.standard_normal(x.shape);H=np.fft.rfft(h,axis=0);H/=np.maximum(1,np.sqrt(np.arange(len(H))))[:,None];h=np.fft.irfft(H,len(x),axis=0);x=x+h/h.std()*10**(-62/20);x*=min(1,.89/abs(x).max());k=int(.03*SR);w=np.linspace(0,1,k)[:,None];x[:k]*=w;x[-k:]*=w[::-1];sf.write(f+'.wav',x,SR);subprocess.run(['ffmpeg','-v','error','-y','-i',f+'.wav','-map_metadata','-1','-b:a','192k',f+'.mp3'],check=True);os.remove(f+'.wav')
def main():
    dry=[sf.read(f'{LIB}/scenes/tuning/{n}-dry.flac',always_2d=True)[0][:,0] for n in('locata_task3_1','locata_task3_2','locata_task5_4','locata_task5_5')];S={}
    def talk(x,secs=6):  # the stretch of the dry voice with most speech in it
        e=np.convolve(x**2,np.ones(480)/480,'same')[::480];on=(e>np.percentile(e,95)*.01).astype(float);c=np.convolve(on,np.ones(secs*100),'valid');i=int(np.argmax(c))*480;return x[i:i+secs*SR],i
    for i,(t,f,(w,l,h),d,face,_) in enumerate(P):
        x,sr=sf.read(f);v=[T((band(x,q,sr)[240:]**2).sum(1),sr) for q in B];v=np.array(v);ok=np.isfinite(v)&(v>.05);v=np.interp(range(9),np.flatnonzero(ok),v[ok]);z=(l-d)*.45
        S[f'{i}a']=dict(part='straight',world=dict(rooms=dict(r=dict(x=[0,w],z=[0,l],high=h,wall='plaster',floor='wood',lasts=[float(q) for q in v]))),**{'from':dict(x=w*.45,z=z,y=1.4,facing=float(np.pi) if face else 0.)},ear=dict(x=w*.45,z=z+d,h=0),push=0,secs=float(max(1.5,v.max()*1.1)))
    S|={k[0]+'b':dict(v,part='wet') for k,v in S.items()};json.dump(S,open(OUT+'/places.json','w'));subprocess.run(['node',ROOT+'/realism/ir.cjs',OUT+'/places.json',OUT+'/ir'],check=True,env={**os.environ,'ROOT':ROOT},stdout=subprocess.DEVNULL);Q=[]
    for i,(t,f,_,_,_,k) in enumerate(P):
        x,sr=sf.read(f);u,_=sf.read(f'{OUT}/ir/{i}a.wav');z,_=sf.read(f'{OUT}/ir/{i}b.wav');mid=lambda q:np.mean(look(q,SR)['drr'][2:8]);want=mid(x);y=u+z;tot=0
        for _ in range(6):g=np.clip(mid(y)-want,-6,6);tot+=g;y=u+z*10**(tot/20)
        print(t,'room moved %.1f dB'%tot,'left %.1f'%(mid(y)-want));a,_=talk(dry[k]);R=[np.stack([fftconvolve(a,q[:,c]) for c in(0,1)],1)[:len(a)+SR//2] for q in(x,y)];Q.append((t,R[0],R[1]))
    for t,n in(('Someone walking about while they talk','locata_task3_2'),('You and someone else, both walking','locata_task5_5')):
        a,i=talk(sf.read(f'{LIB}/scenes/tuning/{n}-dry.flac',always_2d=True)[0][:,0],8);x=sf.read(f'{LIB}/scenes/tuning/{n}.flac')[0][i:i+8*SR];y=np.fromfile(f'{WALK}/ours/{n}.f32','<f4').reshape(-1,2).astype(float)[i:i+8*SR];Q.append((t,x,y))
    r=random.Random(11);r.shuffle(Q);L=[]
    for i,(t,x,y) in enumerate(Q,1):
        y=fit(x,y);real='AB'[r.random()<.5]
        for s,z in((real,x),('AB'.replace(real,''),y)):out(z,f'{OUT}/clips/{i}{s}')
        L.append(dict(place=t,real=real,A=f'clips/{i}A.mp3',B=f'clips/{i}B.mp3'));print(i,t,real)
    json.dump(L,open(OUT+'/pairs.json','w'),indent=1);v=subprocess.run(['git','-C',ROOT,'log','-1','--format=%h'],capture_output=True,text=True).stdout.strip()
    open(OUT+'/index.html','w').write((Path(__file__).parent/'pairs.html').read_text().replace('/*PAIRS*/[]',json.dumps(L)).replace('/*ENGINE*/',v))
main()
