"""Does choosing among the engine's measured heads cut front and back mix-ups?   python3 ears.py HEADS_FOLDER PEOPLE_FOLDER [ORDER,OF,HEADS]
A listener model after Baumgartner, Majdak and Laback, 2014 (doi 10.1121/1.4887447): we compare the shape of the treble that arrives with what
our own ears do from every direction, and pick a direction by likeness. The listeners are everybody in PEOPLE_FOLDER, .sofa files
of sets the engine takes no heads from: CIPIC and HUTUBS (both allow commercial use), not RIEC (it doesn't). Take the dummies out first:
CIPIC 021 and 165, HUTUBS pp1 and pp96, and pp88, who is pp22 again. Only a model: it says whether a choice is worth offering, not what a person will score."""
import sys,glob,os
import numpy as np,h5py
from scipy.spatial import cKDTree
HEADS,PEOPLE=sys.argv[1:3];NAMES=(sys.argv[3] if len(sys.argv)>3 else 'D1,D2,H7,H10,H12,H13,H15,H20').split(',')
SENS=float(os.environ.get('SENS',0));GAMMA=6;SMEAR=17   # SENS is set so that people do about as well with their own ears as real people do, 10 wrong in 100
erb=lambda f:21.4*np.log10(1+.00437*f);inv=lambda e:(10**(e/21.4)-1)/.00437
C=inv(np.arange(erb(700),erb(16000),1))                    # one band an ear-width, 700 Hz to 16 kHz
def bands(h,sr):                                            # ... x taps -> ... x bands, dB, through ear-shaped filters
    n=1024;P=np.abs(np.fft.rfft(h,n))**2;f=np.fft.rfftfreq(n,1/sr);W=np.stack([(1+(f-c)**2/(1.019*24.7*(.00437*c+1))**2)**-4. for c in C]);return 10*np.log10(P@W.T+1e-12)
ANG=np.arange(-30,211,5.)                                   # median plane: 0 ahead, 90 up, 180 behind
def engine(n):                                              # 37 heights x 72 ways round, one ear
    b=open(f'{HEADS}/{n}.bin','rb').read();N=37*72;h=np.frombuffer(b,'<i2',N*128,4+N*4).reshape(37,72,128).astype(float)
    B=bands(h,48000);w=np.cos(np.radians(np.arange(-90,91,5)));m=(10**(B/10)*w[:,None,None]).sum((0,1))/w.sum()/72;D=B-10*np.log10(m)
    el=lambda a:a if a<=90 else 180-a
    return np.stack([D[int(round((el(a)+90)/5)),0 if a<=90 else 36] for a in ANG]),B
U=np.arange(2000)+.5;Z=1-2*U/2000;A=U*np.pi*(3-5**.5);EVEN=np.stack([np.cos(A)*(1-Z*Z)**.5,np.sin(A)*(1-Z*Z)**.5,Z],1);EVEN=EVEN[Z>-.7]   # directions spread evenly, so that a crowded part of a set doesn't count for more
def person(f):
    with h5py.File(f) as x:h=x['Data.IR'][:];p=x['SourcePosition'][:];sr=float(x['Data.SamplingRate'][0])
    B=bands(h,sr);a,e=np.radians(p[:,0]),np.radians(p[:,1]);near=cKDTree(np.stack([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)],1)).query(EVEN)[1];m=(10**(B[near]/10)).mean(0);D=(B-10*np.log10(m)).mean(1);az=(p[:,0]+180)%360-180;el=p[:,1]
    q=np.flatnonzero((np.abs(az)<1)|(np.abs(np.abs(az)-180)<1));a=np.where(np.abs(az[q])<1,el[q],180-el[q]);o=np.argsort(a);a=a[o];d=D[q][o];return np.stack([np.interp(ANG,a,d[:,k]) for k in range(d.shape[1])],1)
def mixups(target,own):                                     # share of answers on the wrong side, for sounds within 30 degrees of straight ahead or behind
    g=lambda D:np.maximum(np.diff(D,axis=1),0);T,O=g(target),g(own);r=[]
    d=np.abs(T[:,None]-O[None]).mean(2);s=1-1/(1+np.exp(-GAMMA*(d-SENS)));k=np.exp(-.5*((ANG[:,None]-ANG[None])/SMEAR)**2);s=(s+1e-9)@k;s/=s.sum(1,keepdims=True)
    F=ANG<90;K=ANG>90
    front=[s[i][K].sum() for i,a in enumerate(ANG) if a<=30];back=[s[i][F].sum() for i,a in enumerate(ANG) if a>=150];return np.mean(front),np.mean(back)
E8=[engine(n) for n in NAMES];L=[person(f) for f in sorted(glob.glob(f'{PEOPLE}/*.sofa'))]
B=E8[0][1];print('check of the file order: treble at the ear side less far side, dB:',round(B[18,18,20:].mean()-B[18,54,20:].mean(),1))
M=np.array([[np.mean(mixups(e[0],p)) for e in E8] for p in L])*100;own=np.array([np.mean(mixups(p,p)) for p in L])*100
O=np.array([np.mean([np.mean(mixups(q,p)) for q in L if q is not p]) for p in L[::1]])*100
q=lambda x:f'{np.mean(x):5.1f}  (most people {np.percentile(x,16):.0f} to {np.percentile(x,84):.0f})'
print(len(L),'listeners. Wrong side of the head, in 100 (50 is guessing)')
print('own ears         ',q(own));print("another person's  ",q(O))
for n,c in zip(NAMES,M.T):print(f'{n:18}',q(c))
best=M.min(1);print(f'best of {len(NAMES)}        ',q(best),'| better than',NAMES[0],'by',q(M[:,0]-best),'| people it helps by 5 or more:',int((M[:,0]-best>=5).sum()))
print('best of',NAMES[0],'and',NAMES[1],'      ',q(M[:,:2].min(1)));print('picked most:',{n:int((M.argmin(1)==i).sum()) for i,n in enumerate(NAMES)})
rng=np.random.default_rng(1)                               # the seven rounds, with a listener who judges each pair with some error
for err in(0,3,6,12):
    r=[]
    for m in M:
        for _ in range(200):
            o=rng.permutation(len(NAMES));b=o[0]
            for n in o[1:]:b=b if m[b]+rng.normal()*err<m[n]+rng.normal()*err else n
            r.append(m[0]-m[b])
    r=np.array(r);print(f'seven rounds, judging with an error of {err:2}: better than {NAMES[0]} by {r.mean():.1f} on average, worse for {np.mean(r<-2)*100:.0f} in 100')
if len(NAMES)>8:                                           # which few serve most people?
    s=[]
    while len(s)<8:s.append(min((i for i in range(len(NAMES)) if i not in s),key=lambda i:M[:,s+[i]].min(1).mean()))
    print('the best few to offer, in order:',' '.join(f'{NAMES[i]} ({M[:,s[:k+1]].min(1).mean():.1f})' for k,i in enumerate(s)))
