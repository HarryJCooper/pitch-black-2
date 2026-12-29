"""Embeds folders of sounds, once each, into emb.npz. Every sound goes through the same door first: mono, 48 kHz, nothing over 10 kHz or under 40 Hz, same loudness, best 10 seconds.
So nothing can be told apart by its file type, its level or its sample rate."""
import sys,glob,os,json,numpy as np,subprocess,concurrent.futures as cf
from scipy.signal import butter,sosfiltfilt
R=48000;SOS=butter(8,[40/(R/2),10000/(R/2)],'band',output='sos')
def load(f,secs=10):
    p=subprocess.run(['ffmpeg','-v','error','-i',f,'-t','40','-f','f32le','-ac','1','-ar',str(R),'-'],capture_output=True);x=np.frombuffer(p.stdout,np.float32).astype(float)
    if len(x)<R*.03 or abs(x).max()<1e-5:return None
    return door(x,secs)
def door(x,secs=10):
    x=np.concatenate([np.zeros(600),x,np.zeros(600)]);x=sosfiltfilt(SOS,x)
    e=np.convolve(x**2,np.ones(960)/960,'same');on=np.where(e>e.max()*1e-5)[0];x=x[max(0,on[0]-480):on[-1]+2400]      # no silence before or after
    n=secs*R
    if len(x)>n:
        c=np.cumsum(np.concatenate([[0],x**2]));s=np.arange(0,len(x)-n,2400);a=s[np.argmax(c[s+n]-c[s])];x=x[a:a+n]
    x=x/(np.sqrt(np.mean(np.sort(x**2)[-len(x)//4:]))+1e-9)*.08;return np.clip(x,-1,1).astype(np.float32)
def run(files):
    import clap
    f='emb.npz';E=dict(np.load(f)) if os.path.exists(f) else {};todo=[k for k in files if k not in E]
    with cf.ThreadPoolExecutor(4) as p:
        for a in range(0,len(todo),64):
            b=todo[a:a+64];W=list(p.map(load,b));ok=[(k,w) for k,w in zip(b,W) if w is not None]
            if ok:
                for (k,_),v in zip(ok,clap.audio([w for _,w in ok])):E[k]=v
            if a//64%4==3:np.savez(f,**E);print(a,flush=True)
    np.savez(f,**E);return E
if __name__=='__main__':
    fs=[f for d in sys.argv[1:] for f in sorted(glob.glob(d,recursive=True)) if f.endswith(('.wav','.mp3','.flac'))];E=run(fs);print(len(fs),'asked,',len(E),'known')
