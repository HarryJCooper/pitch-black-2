"""Does a ring go on to its end as it began?   python realism/last.py SCORE_OUT [SCORE_OUT ...]
How far the sound 40 and 50 dB down lies over (+) or under (-) the straight line of its fade from -5 to -25 dB, for what score.py --out left behind and for real rooms.
A recording is used only where its own noise is 8 dB further down, which still lifts it by up to .6 dB."""
import sys,os,glob,json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt
from concurrent.futures import ProcessPoolExecutor
L=os.environ.get('REAL','/mnt/project-files/acoustic-world/real-world/')
# level of the last stretch of the ring against the straight line of -5..-25 dB: 0 = goes on as it began, minus = let go early
def deep(f):
    x,sr=sf.read(f);x=x if x.ndim>1 else x[:,None];o=[];j=int(np.argmax(abs(x).max(1)>.3*abs(x).max()))
    for lo,hi in((500,1000),(1000,2000),(2000,4000)):
        q=(sosfiltfilt(butter(3,[lo,hi],'band',fs=sr,output='sos'),x,axis=0)**2).sum(1)[j:];w=int(.03*sr);e=q[:len(q)//w*w].reshape(-1,w).mean(1);l=10*np.log10(e/e.max()+1e-30);t=np.arange(len(l))*.03
        noise=np.median(l[-max(5,len(l)//10):]);k=int(np.argmax(l));a=np.arange(len(l))
        def cross(v):
            m=np.where((l<v)&(a>k))[0];return m[0] if len(m) else len(l)
        i,jn=cross(-5),cross(-25)
        if jn-i<4:o+=[np.nan]*2;continue
        s,c=np.polyfit(t[i:jn],l[i:jn],1);r=[]
        for d in(-40,-50):
            at=(d-c)/s;n=int(at/.03)
            if n+2>=len(l) or(noise>d-8 and R):r.append(np.nan);continue
            r.append(10*np.log10(np.mean(10**(l[max(0,n-2):n+3]/10))+1e-30)-np.mean(s*t[max(0,n-2):n+3]+c))
        o+=[max(v,-40) for v in r]
    return o
R=''
def real(f):
    global R;R='real';return deep(f)
if __name__=='__main__':
    np.set_printoptions(precision=1,suppress=True,linewidth=150);I=json.load(open(L+'tuning/index.json'));by={}
    for r in I:by.setdefault(r['set'],[]).append(L+r['file'] if 'tuning' in r['file'] else L+'tuning/'+r['file'])
    print('dB over the line at -40, -50 for 500-1k, 1-2k, 2-4k')
    with ProcessPoolExecutor(4) as p:
        for n in sys.argv[1:]:
            fs=[f for f in sorted(glob.glob(os.path.join(n,'*/*.wav'))) if '-straight' not in f];g={}
            for f,v in zip(fs,p.map(deep,fs)):g.setdefault(f.split('/')[-2],[]).append(v)
            for k,v in g.items():print(f'ours    {k:14}{len(v):4}',np.nanmedian(np.array(v),0))
        for s,f in by.items():
            f=f[::max(1,len(f)//30)];v=np.array(list(p.map(real,f)));print(f'real    {s:14}{len(f):4}',np.nanmedian(v,0),'usable',np.isfinite(v).sum(0))
