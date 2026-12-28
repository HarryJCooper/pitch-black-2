"""Does each check give the right answer when the answer is known?   python3 soundcheck/selftest.py [repo with data.js]
Builds rooms, voices and mixes to order, then asks the checks about them."""
import sys,re,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from spaces import *
R=48000;REPO=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).resolve().parents[1]);rng=np.random.default_rng(7);good=bad=0
def ok(name,want,got,right):
    global good,bad
    good+=bool(right);bad+=not right;print(f"{'ok   ' if right else 'WRONG'} {name}: wanted {want}, got {got}")
_idx=None
def sound(n):
    global _idx
    if _idx is None:_idx=json.loads(re.findall(r'PB.index = (\{.*?\});',(REPO/'data.js').read_text(),re.S)[-1])
    i,o,l=_idx[n];f=open(REPO/f'audio/scene{i+1}.flac','rb');f.seek(o)
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar',str(R),'-'],input=f.read(l),capture_output=True,check=True).stdout,np.float32)
def pick(pat):
    sound('st_stone0');return sorted(k for k in _idx if re.fullmatch(pat,k))
def tail(t,wet,secs=None):
    """A room's ring with a known time for 60 dB, different at each ear."""
    n=int(R*min(8,t*1.2));x=rng.standard_normal((n,2))*(10**(-3*np.arange(n)/R/t))[:,None];x/=np.sqrt((x**2).sum(0).mean());return x*wet
def conv(x,h):
    n=len(x)+len(h);N=1<<int(np.ceil(np.log2(n)));return np.fft.irfft(np.fft.rfft(x,N)[:,None]*np.fft.rfft(h,N,axis=0),N,axis=0)[:len(x)]
def pinkish(n,lo,hi):
    X=np.fft.rfft(rng.standard_normal((n,2)),axis=0);f=np.fft.rfftfreq(n,1/R);X*=(((f>lo)&(f<hi))/np.sqrt(np.maximum(f,20)))[:,None];x=np.fft.irfft(X,n,axis=0);return x/np.sqrt((x**2).mean())
def room(secs,t,floor='stone',bed=(60,900),bedlevel=-52,wet=.45,extra=()):
    """Somebody walking, with the odd knock, in a room that rings for t seconds."""
    n=int(secs*R);x=np.zeros(n);S=[sound(k) for k in pick(rf'st_{floor}\d')];at=.5
    while at<secs-1:
        s=S[rng.integers(len(S))];i=int(at*R);s=s[:n-i];x[i:i+len(s)]+=s*rng.uniform(.5,1)*.5;at+=rng.uniform(.5,.75) if rng.random()>.18 else rng.uniform(1.6,2.6)
    for k in extra:
        for at in np.arange(3,secs-4,7.3):s=sound(k);i=int(at*R);s=s[:n-i];x[i:i+len(s)]+=s*.5
    y=np.stack([x,x],1)
    if t:y=y+conv(x,tail(t,wet))
    return (y+pinkish(n,*bed)*10**(bedlevel/20)).astype(np.float32)
def place(name,x):
    import wave
    f=Path(tmp)/(re.sub(r'\W','_',name)+f'_{rng.integers(1e9)}.f32.wav');import soundfile as sf;sf.write(f,x,R,subtype='FLOAT');return look(Place(name,f).hear())
TT=(0,.3,.6,1.2,2.5,5)
def many(L):
    X=[(n,room(*a)) for n,a in L]
    with ThreadPoolExecutor(3) as e:return list(e.map(lambda a:place(*a),X))
def spaces():
    print('\nHow long a room rings (known, in seconds)');G=[]
    for fl in ('stone','metal'):
        got=[]
        for t,p in zip(TT,many([(f'{t}',(45,t,fl)) for t in TT])):
            v=p.rings;got.append(v or 0);G.append((t,v))
            ok(f'{fl} steps, room rings {t}s',f'{t}s' if t>1 else 'under 0.7s',f'{v and round(v,2)}s ({p.size})',(v is not None and v<.7) if t<1 else v and .7<v/t<1.4)
        ok(f'{fl}: longer rooms always measure longer','rising',[round(g,2) for g in got],all(b>a for a,b in zip(got[2:],got[3:])))
    print('\nAre two places the same?')
    mk=dict(cell=(.3,'stone',(60,300),-55),church=(3.,'stone',(60,900),-52),pump=(1.,'metal',(60,2500),-38),quiet=(0,'soft',(60,300),-66))
    P=many([(k,(60,t,f,b,l)) for k,(t,f,b,l) in mk.items()]);T=whereami(P);s,c=score(T);ok('four clearly different places','told apart, over 90%',f'{s:.0%} (guessing gets {c:.0%})',s>.9)
    A,E=alike(P);twin=many([(f'twin{i}',(60,1.,'stone')) for i in range(4)]);s2,_=score(whereami(twin));ok('four copies of one place','about 25%, no better than guessing',f'{s2:.0%}',s2<.45)
    B,F=alike(twin);iu=np.triu_indices(4,1);ok('steps apart, copies','under 1.5',f'{B[iu].max():.1f} at most',B[iu].max()<1.5);ok('steps apart, different places','over 3',f'{A[iu].min():.1f} at least',A[iu].min()>3)
    same=many([(f'e{i}',(60,1.,'stone',b,l)) for i,(b,l) in enumerate([((60,300),-55),((60,2500),-40),((800,5000),-46),((60,900),-62)])])
    r=[p.rings for p in same if p.rings];ok('one room under four backgrounds rings the same','near 1s each',[round(x,2) for x in r],len(r)>=3 and max(r)/min(r)<1.5)
    ok('... but the background tells them apart','over 90%',f'{score(whereami(same))[0]:.0%}',score(whereami(same))[0]>.9)
def lines(n,least=1.6,most=5):
    v=[k for k in pick(r'v_\w+')];rng.shuffle(v);o=[]
    for k in v:
        x=sound(k)
        if least<len(x)/R<most and (speech(x[::3].copy())>.5).mean()>.75:o.append((k,x/np.sqrt((x**2).mean())*.08))
        if len(o)==n:break
    return o
def put(secs,items,bed=-60,band=(60,900)):
    y=pinkish(int(secs*R),*band)*10**(bed/20)
    for t,x in items:i=int(t*R);x=np.stack([x,x],1) if x.ndim==1 else x;x=x[:len(y)-i];y[i:i+len(x)]+=x
    return y.astype(np.float32)
def talk():
    import talk as K
    print('\nTalk, quiet and pace')
    L=lines(24);t=4.;when=[];it=[]
    for i,(k,x) in enumerate(L):
        it.append((t,x));when.append((t,t+len(x)/R));t+=len(x)/R+(.3 if 8<=i<16 else 6)
    secs=t+20;S=[sound(k) for k in pick(r'st_stone\d')];it+=[(a,S[j%10]*.4) for j,a in enumerate(np.arange(1,secs-1,.62))]
    p=K.pacing(place('pace',put(secs,it)));on=np.zeros(p.b.n,bool);true=on.copy()
    for a,z in p.talk:on[int(a*FPS):int(z*FPS)]=1
    for a,z in when:true[int(a*FPS):int(z*FPS)]=1
    ok('finds speech over footsteps','over 88% of the time right',f'{(on==true).mean():.0%}',(on==true).mean()>.88)
    ok('footsteps alone are not speech','0s',f'{sum(z-a for a,z in p.talk if a>when[-1][1]+1):.1f}s',sum(z-a for a,z in p.talk if a>when[-1][1]+1)<.5)
    a,z=p.longest;ok('finds the nine lines run together',f'{when[8][0]:.0f} to {when[16][1]:.0f}s',f'{a:.0f} to {z:.0f}s',abs(a-when[8][0])<2 and abs(z-when[16][1])<2)
    ok('longest time free to act','about 26s',f'{p.free:.0f}s',23<p.free<29)
def mix():
    import talk as K
    print('\nCan you hear it?');L=lines(12,2);V={}
    for snr in (20,8,0,-8,-16):
        it=[(3+i*8,x) for i,(k,x) in enumerate(L[:8])];p=place(f'snr{snr}',put(70,it,-22-snr,(150,7000)))
        V[snr]=float(np.median([K.clear(p.b,int(t*FPS),int((t+len(x)/R)*FPS),near(p,it)) for t,x in it]))
    ok('speech gets less clear as noise rises','falling',[round(v,2) for v in V.values()],all(a>b for a,b in zip(V.values(),list(V.values())[1:])));ok('clear speech passes, buried speech fails','over and under 0.45',f'{V[8]:.2f} and {V[-8]:.2f}',V[8]>.45>V[-8])
    it=[(3+i*8,x) for i,(k,x) in enumerate(L[:8])];duck=[]
    for depth in (0,18):                                                  # a loud background that dips under each line, or doesn't
        y=put(70,[],-14,(150,7000));v=put(70,it,-90)
        for t,x in it:a,b=int((t-.1)*R),int((t+len(x)/R+.1)*R);y[a:b]*=10**(-depth/20)
        p=place('dip',v+y);duck.append(float(np.median([K.clear(p.b,int(t*FPS),int((t+len(x)/R)*FPS),near(p,it)) for t,x in it])))
    ok('a background that dips under the voice is given credit','under 0.45, then over',[round(v,2) for v in duck],duck[0]<.45<duck[1])
    k=sound(pick(r'st_stone\d')[0]);hits=np.arange(3,60,2.9)
    for g,want in ((.5,0),(.012,1)):
        p=place('cue',put(64,[(t,k*g) for t in hits],-34,(100,9000)));p.cues=[(t,'tap') for t in hits]+[(t,'tap2') for t in ()];K.cues(p);c=p.cue['tap'];ok('a loud knock is heard' if not want else 'a faint knock under noise is caught',f'{want:.0%} lost',f"{c['lost']/c['n']:.0%} lost",abs(c['lost']/c['n']-want)<.2)
    from scipy.signal import butter,sosfilt
    dull=sosfilt(butter(2,500,fs=R,output='sos'),k).astype(np.float32);p=place('pair',put(64,[(t,(k if i%2 else dull)*.5) for i,t in enumerate(hits)],-62));p.cues=[(t,'tap:open' if i%2 else 'tap:wall') for i,t in enumerate(hits)];K.cues(p);n,a,b,d,e=p.pairs[0]
    ok('muffled against clear','wall much duller',f'{b if e>0 else a} duller by {abs(e):.0f} dB',abs(e)>8 and (b if e>0 else a)=='wall')
def aim():
    import aim as M
    print('\nLeft and right');L=lines(6,2)
    for name,pan in (('middle',0.),('hard right',1.),('hard left',-1.),('a little right',.35)):
        it=[]
        for i,(k,x) in enumerate(L):g=10**(np.array([-pan,pan])*9/20);it.append((2+i*6,(x[:,None]*g).astype(np.float32)))
        p=M.side(place('aim',put(40,it,-64)));v=p.voice
        want=dict([('middle',lambda:abs(v['mean'])<1 and v['right']<.03),('hard right',lambda:v['mean']>12 and v['right']>.8),('hard left',lambda:v['mean']<-12 and v['left']>.8),('a little right',lambda:3<v['mean']<9)])[name]();ok(f'voice {name}',name,f"{v['mean']:+.1f} dB, hard left {v['left']:.0%}, hard right {v['right']:.0%}",want)
def voice():
    import voices as Q
    print('\nVoices');A=Q.clips(REPO);by={}
    for k,v in A.items():by.setdefault(v[0],[]).append(k)
    big=[k for k,_ in sorted(by.items(),key=lambda x:-len(x[1]))[:5]];X=[];Y=[];W=[]
    for w in big:
        for k in list(rng.permutation(by[w])):
            x=Q.wav(*A[k][2:])
            if len(x)>32000 and Y.count(w)<8:X.append(x[:16000*7]);Y.append(w);W.append(A[k][1] if len(x)<=16000*7 else None)
    N=X[:12];good=np.median(Q.natural(N));noisy=np.median(Q.natural([x+rng.standard_normal(len(x)).astype(np.float32)*.03 for x in N]));tele=np.median(Q.natural([(np.round(np.convolve(x,np.ones(8)/8,'same')*12)/12).astype(np.float32) for x in N]))
    ok('noisy and crushed takes score lower','at least 0.7 lower',f'{good:.1f} clean, {noisy:.1f} noisy, {tele:.1f} crushed',noisy<good-.7 and tele<good-.7)
    H=Q.heard(N);r=[Q.wrong(w,t) for w,t in zip(W[:12],H) if w];x=[Q.wrong(w,t) for w,t in zip(W[1:12],H) if w];ok('right words pass, wrong words fail','under 15% and over 80% missed',f'{np.mean(r):.0%} and {np.mean(x):.0%}',np.mean(r)<.15 and np.mean(x)>.8)
    V=Q.who(X);Y=np.array(Y);g=lambda w,h:V[np.flatnonzero(Y==w)[h::2]]
    same=[Q.alike(g(w,0),g(w,1)) for w in big];diff={(a,b):Q.alike(V[Y==a],V[Y==b]) for i,a in enumerate(big) for b in big[i+1:]};ok('a character matches itself',f'over {Q.SAME}',[round(x,2) for x in same],min(same)>Q.SAME-.03)
    ok('different characters mostly do not',f'under {Q.SAME}',{'/'.join(k):round(v,2) for k,v in diff.items()},np.median(list(diff.values()))<Q.SAME)
def near(p,it):
    on=np.zeros(p.b.n,bool)
    for t,x in it:on[int((t-.15)*FPS):int((t+len(x)/R+.45)*FPS)]=1
    return on
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        only=sys.argv[2:]
        for m in ('spaces','mix','talk','aim','voice'):
            if not only or m in only:globals()[m]()
    print(f'\n{good} right, {bad} wrong');sys.exit(bad>0)
