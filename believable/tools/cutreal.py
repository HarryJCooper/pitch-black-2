"""Real recordings, cut the way ours are cut: same lengths as our sounds of that kind, faded, through a lossy file once, so the judge can't mistake 'edited' for 'fake'."""
import json,os,random,subprocess,numpy as np,soundfile as sf,concurrent.futures as cf
from judge import REAL,O,K
random.seed(5);J=[]
D={k:[sf.info(f).duration for f,v in O.items() if v['kind']==k] for k in K}
for k in K:
    if len(REAL[k])<8 or not D[k]:continue
    L=REAL[k][:];random.shuffle(L)
    for f in L[:22]:J.append((k,f,random.choice(D[k])))
def go(j):
    k,f,d=j;o=f"cutreal/{k.replace(' ','_').replace('/','-')}__{os.path.basename(f)[:-4]}.wav"
    if os.path.exists(o):return
    b=subprocess.run(['ffmpeg','-v','error','-i',f,'-t','40','-c:a','libvorbis','-q:a','5','-f','ogg','-'],capture_output=True).stdout
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar','48000','-'],input=b,capture_output=True).stdout,np.float32)
    n=int(d*48000);
    if len(x)>n:
        h=np.convolve(x**2,np.ones(480)/480,'same')[::480];a=max(0,int(np.argmax(h)*480-.02*48000));a=min(a,len(x)-n);x=x[a:a+n]
    x=x.copy();m=min(len(x)//4,1200);x[:48]*=np.linspace(0,1,48);x[-m:]*=np.linspace(1,0,m);sf.write(o,x,48000)
if __name__=='__main__':
    with cf.ThreadPoolExecutor(4) as p:list(p.map(go,J))
    print(len(J))
