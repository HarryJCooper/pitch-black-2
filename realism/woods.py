"""Is a wood as loud, and does it die away, like real ones?   python -I realism/woods.py REAL     REAL is the folder that holds woods/ and real-world/
Three real woods: Koli in summer and snow (OpenAIR; 1way is a loudspeaker facing the microphone, 4way one that plays all round, 7 to 11 m off), one recorded at 5, 10 and 20 m, and a winter one with firecrackers at unknown distances (both CC0).
At 8 kHz ours is heard through a head and theirs by a bare microphone, so the two can't be put side by side there. Prints, scores nothing."""
import soundfile as sf,numpy as np,glob,sys,os,json,subprocess,tempfile
from scipy.signal import butter,sosfiltfilt
ED=[.005,.02,.05,.1,.2,.4,.8]
def one(f):
    x,sr=sf.read(f,always_2d=True);x=x[:,:2];x=np.r_[np.zeros((int(.05*sr),x.shape[1])),x];p=(x**2).sum(1);a=int(p.argmax());lo=max(0,a-int(.02*sr));o=lo+np.flatnonzero(p[lo:a+1]>p[a]*.03)[0];R={}
    for fc in(500,1000,2000,4000,8000):
        y=(sosfiltfilt(butter(3,[fc/1.41,min(fc*1.41,sr*.49)],'band',fs=sr,output='sos'),x,axis=0)**2).sum(1);n=np.median(y[-int(.15*sr):]) if len(y)>1.5*sr else 0
        w=np.array([y[o+int(s*sr):o+int(t*sr)].sum() for s,t in zip(ED,ED[1:])]);d=y[max(0,o-96):o+240].sum();L=10*np.log10(w/w.sum()+1e-9)
        z=np.cumsum(y[o+240:o+int(1.6*sr)][::-1])[::-1];z=10*np.log10(z/z[0]+1e-12);i=np.flatnonzero(z<-5)[0];j=np.flatnonzero(z<-25)[0] if (z<-25).any() else len(z)-1;T=60*(j-i)/sr/(z[i]-z[j])
        R[fc]=np.r_[10*np.log10(w.sum()/d),T,L]
    return R
REAL=sys.argv[1];S={'5 10 20 m':[glob.glob(f'{REAL}/woods/nox_{d}m.*')[0] for d in(5,10,20)],'winter wood':sorted(glob.glob(REAL+'/woods/winter_*'))}
K=REAL+'/real-world/tuning/openair/koli_national_park_'
S['koli summer']=sorted(glob.glob(K+'summer*1way*'));S['koli winter']=sorted(glob.glob(K+'winter*1way*'));S['summer 4way']=sorted(glob.glob(K+'summer*4way*'));S['winter 4way']=sorted(glob.glob(K+'winter*4way*'))
H=os.path.dirname(os.path.abspath(__file__));out=tempfile.mkdtemp();W=json.load(open(H+'/outdoors.json'))['wood_koli']['world']
json.dump({f'p{p}_{d}':{'world':W,'push':p,'secs':3,'from':{'x':0,'z':-d/2},'ear':{'x':0,'z':d/2,'h':0}} for p in(0,1) for d in(5,10,20)},open(out+'/w.json','w'))
subprocess.run(['node',H+'/ir.cjs',out+'/w.json',out],check=True,stdout=subprocess.DEVNULL,timeout=300)
for p in(0,1):S[f'ours push {p}']=[f'{out}/p{p}_{d}.wav' for d in(5,10,20)]
A={k:[one(f) for f in v] for k,v in S.items()}
print('columns: echo against direct dB, seconds to die, then share of the echo in dB: 5-20 20-50 50-100 100-200 200-400 400-800 ms')
for fc in(500,1000,2000,4000,8000):
    print(fc)
    for k,v in A.items():print('  %-12s'%k,' '.join('%6.1f'%q for q in np.median([r[fc] for r in v],0)))
print('echo against direct, 5 10 20 m, by band');[print(k,[[round(float(r[fc][0]),1) for fc in r] for r in A[k]]) for k in('5 10 20 m','ours push 0','ours push 1')]
