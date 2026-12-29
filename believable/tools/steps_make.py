"""Finds recordings of one person walking and cuts their single steps. Prints how each compares with your own steps in the game (loudness taken out)."""
import sys,json,os,numpy as np,soundfile as sf,pickle,concurrent.futures as cf
from scipy.signal import butter,sosfiltfilt
from bellcheck import load
R=48000;D=pickle.load(open('big/ix.pkl','rb'));P=json.load(open('big/pick.json'))
EDGE=np.geomspace(60,12000,25)
def shape(y):
    F=abs(np.fft.rfft(y*np.hanning(len(y)),R))**2;f=np.arange(len(F));return 10*np.log10(np.array([F[(f>=a)&(f<b)].mean() for a,b in zip(EDGE[:-1],EDGE[1:])])+1e-12)
def cut(i,lo=.28,hi=1.4,n=14):
    x=load(f'big/a/{i}')[:R*60];x=sosfiltfilt(butter(2,45/(R/2),'high',output='sos'),x);e=np.sqrt(np.convolve(x**2,np.ones(720)/720,'same'))[::240]+1e-8;d=20*np.log10(e);pk=np.percentile(d,99);fl=np.percentile(d,8);on=[]
    r=np.array([d[k:k+4].max()-d[max(0,k-16):max(1,k-2)].mean() if k>16 else 0 for k in range(len(d))])
    for k in np.argsort(-r):
        if r[k]<9:break
        if d[k:k+8].max()<pk-14:continue
        if all(abs(k-j)>int(lo*200) for j in on):on.append(int(k))
    on=sorted(on);S=[]
    for q,k in enumerate(on):
        nx=on[q+1] if q+1<len(on) else k+160
        a=max(0,k*240-720);b=min(len(x),a+int(min(.46,(nx-k)/200-.02)*R));y=x[a:b].copy()
        if len(y)<.2*R:continue
        t=d[k:min(len(d),k+90)];p=int(t.argmax());z=np.flatnonzero(t[p:]<t[p]-20);y[:240]*=np.linspace(0,1,240);m=len(y)//4;y[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;S.append((y,k/200,z[0]/200 if len(z) else 9,t[p]-fl))
    gap=np.diff(on)/200 if len(on)>2 else np.array([9.]);return S,float(np.median(gap)),float(pk-fl)
if __name__=='__main__':
    import glob
    own=np.array([shape(load(f)) for f in sorted(glob.glob('ours/follow/st_stone*.wav'))]);own-=own.mean(1,keepdims=True);O=own.mean(0);bt=np.array([shape(load(f)) for f in sorted(glob.glob('ours/follow/boot?.wav'))]);bt-=bt.mean(1,keepdims=True);print('game boots differ from your own steps by',round(float(np.sqrt(((bt.mean(0)-O)**2).mean())),1),'dB')
    ids=[i for i in P[sys.argv[1]] if os.path.exists(f'big/a/{i}')]
    def one(i):
        try:return i,cut(i)
        except Exception as e:return i,None
    with cf.ThreadPoolExecutor(4) as p:res=list(p.map(one,ids))
    for i,r in res:
        if not r or len(r[0])<5:continue
        S,g,s=r;sh=np.array([shape(y[0]) for y in S]);sh-=sh.mean(1,keepdims=True);m=sh.mean(0);low=m[:8].mean()-m[8:].mean();print(i,D[i][1][:38],'|',D[i][2],f'| {len(S)} steps, every {g:.2f}s, snr {s:.0f}, falls 20 dB in {1000*np.median([y[2] for y in S]):.0f} ms, from yours {np.sqrt(((m-O)**2).mean()):.1f} dB, steadiness {sh.std(0).mean():.1f}, low {low:.0f}')
