"""Real people walking and talking, played again through the engine.   python3 real/walk.py ENGINE_ROOT LIBRARY OUT [--score-only]
The dry voice from a microphone at the talker's mouth goes into the engine, with everyone where they really were. What comes out is held
against what a dummy head in the room really heard. Loudness and colour that never change are the microphones' and are taken out: this asks
whether the engine CHANGES as the real thing does when people move and turn."""
import sys,os,json,subprocess,glob,numpy as np,soundfile as sf
from scipy.signal import butter,sosfiltfilt,correlate
A=[a for a in sys.argv[1:] if a[0]!='-'];ROOT,LIB,OUT=[os.path.abspath(a) for a in A[:3]];only='--score-only' in sys.argv;SR=48000;B=[250,500,1000,2000,4000,8000];W,HOP=int(.25*SR),int(.125*SR)
os.makedirs(OUT,exist_ok=True)
RING=[.7,.65,.6,.55,.55,.55,.5,.45,.35]                     # the corpus says .55 s; the shape is a usual one
band=lambda x,f:sosfiltfilt(butter(4,[f/2**.5,min(f*2**.5,.49*SR)],'band',fs=SR,output='sos'),x,axis=0)
def win(e):c=np.cumsum(np.r_[np.zeros((1,)+e.shape[1:]),e],0);i=np.arange(0,len(e)-W,HOP);return (c[i+W]-c[i])/W
def look(x,dry):
    o={};ed=[win(band(dry,f)**2) for f in B];full=win(dry**2);on=full>np.percentile(full,95)*10**-2.2;off=full<np.percentile(full,95)*10**-4;o['on']=on;G=[];I=[];C=[]
    for j,f in enumerate(B):
        y=band(x,f);e=win(y**2);noise=np.median(e[off],0) if off.sum()>8 else np.percentile(e,3,axis=0);v=np.maximum(e-noise,e*.1);ok=(e>3*noise).all(1)&(ed[j]>np.percentile(ed[j][on],20));m=np.where(ok,1,np.nan)
        G.append(m*10*np.log10(v.mean(1)/ed[j]));I.append(m*10*np.log10(v[:,1]/v[:,0]));c=win(y[:,0]*y[:,1])/np.sqrt(e[:,0]*e[:,1]);C.append(m*c)
    o['gain'],o['side'],o['agree']=map(np.array,(G,I,C));y=sosfiltfilt(butter(4,[300,3000],'band',fs=SR,output='sos'),x,axis=0);T=[];L=48
    for i in range(0,len(x)-W,HOP):
        a,b=y[i:i+W,0],y[i:i+W,1];n=2*W;q=np.fft.rfft(b,n)*np.conj(np.fft.rfft(a,n));r=np.fft.irfft(q/(abs(q)+1e-12)**.8);r=np.r_[r[-L:],r[:L+1]];T.append((np.argmax(r)-L)/SR*1e6)
    o['itd']=np.where(on,T,np.nan);
    # how much of the voice's own rise and fall is left once the room has smeared it, 3 to 10 times a second
    env=lambda s:np.sqrt(win_(s));win_=lambda s:np.convolve(s**2,np.ones(960)/960,'same')[::480];M=[]
    for f in(500,1000,2000,4000):
        a=env(band(dry,f));b=env(band(x,f).mean(1));h=butter(2,[3,10],'band',fs=100,output='sos');M.append(20*np.log10((sosfiltfilt(h,b).std()/b.mean())/(sosfiltfilt(h,a).std()/a.mean())))
    o['smear']=np.array(M);return o
def main():
    J={};real={};half={}
    for f in sorted(glob.glob(LIB+'/scenes/*/locata_task[35]_*.json')):
        n=os.path.basename(f)[:-5];P=json.load(open(f));x,_=sf.read(f[:-5]+'.flac');d,_=sf.read(f[:-5]+'-dry.flac',always_2d=True);L=[]
        for i in range(d.shape[1]):q=f'{n}.{i}.f32';d[:,i].astype('<f4').tofile(f'{OUT}/{q}');L.append(q)
        J[n]=dict(path=P,dry=L,secs=len(x)/SR,push=0,world=dict(rooms=dict(r=dict(x=[-3.55,3.55],z=[-4.9,4.9],high=3,wall='plaster',floor='carpet',lasts=RING))));real[n]=(x,d);half[n]='kept' if 'kept-back' in f else 'tuning'
    json.dump(J,open(OUT+'/jobs.json','w'));H=os.path.dirname(os.path.abspath(__file__));subprocess.run(['node',H+'/walk.cjs',ROOT,OUT+'/jobs.json',OUT+'/ours'],check=True,stdout=subprocess.DEVNULL)
    out={}
    for n,(x,d) in real.items():
        y=np.fromfile(f'{OUT}/ours/{n}.f32','<f4').reshape(-1,2).astype(float);y=y[:len(x)];sf.write(f'{OUT}/ours/{n}.wav',y/abs(y).max()*.7,SR);a,b=look(x,d[:,0]),look(y,d[:,0]);r={}
        for k in('gain','side'):
            u,v=a[k],b[k];ok=np.isfinite(u)&np.isfinite(v);u=np.where(ok,u,np.nan);v=np.where(ok,v,np.nan)
            if k=='gain':u=u-np.nanmean(u,1,keepdims=True);v=v-np.nanmean(v,1,keepdims=True)
            r[k]=[(round(float(np.nanstd(p)),1),round(float(np.nanstd(q)),1),round(float(np.sqrt(np.nanmean((p-q)**2))),1),round(float(np.corrcoef(p[np.isfinite(p)],q[np.isfinite(p)])[0,1]),2)) for p,q in zip(u,v)]
        ok=np.isfinite(a['itd'])&np.isfinite(b['itd']);r['itd']=(float(np.median(abs(a['itd']-b['itd'])[ok])),float(np.corrcoef(a['itd'][ok],b['itd'][ok])[0,1]),float(np.std(a['itd'][ok])),float(np.std(b['itd'][ok])))
        r['agree']=[(round(float(np.nanmean(p)),2),round(float(np.nanmean(q)),2)) for p,q in zip(a['agree'],b['agree'])];r['smear']=[(round(float(p),1),round(float(q),1)) for p,q in zip(a['smear'],b['smear'])]
        out[n]=dict(half=half[n],**r)
        if half[n]=='tuning' and not only:
            print('\n'+n);print('  octave                          '+''.join(f'{f:>8d}' for f in B))
            for k,t in(('gain','loudness'),('side','side to side')):
                for i,w in enumerate(('real, spread dB','ours, spread dB','dB apart','moves alike, 1 is always')):print(f'  {t:13s}{w:26s}'[:34]+''.join(f'{q[i]:8.2f}' for q in r[k]))
            print('  the ears agree   real           '+''.join(f'{p:8.2f}' for p,_ in r['agree']));print('                   ours           '+''.join(f'{q:8.2f}' for _,q in r['agree']))
            print('  direction by time: %.0f millionths apart, moves alike %.2f, spread real %.0f ours %.0f'%r['itd']);print('  smearing of the voice, dB, real then ours at 500, 1k, 2k, 4k:',r['smear'])
    json.dump(out,open(OUT+'/walk.json','w'));print()
    for h in('tuning','kept'):
        R=[r for r in out.values() if r['half']==h];g=lambda k,i:np.mean([[q[i] for q in r[k]] for r in R]);print(f"{h:7s} loudness {g('gain',2):.1f} dB apart, alike {g('gain',3):.2f};  side {g('side',2):.1f} dB apart, alike {g('side',3):.2f};  time between ears {np.mean([r['itd'][0] for r in R]):.0f} millionths apart;  ears agree {np.mean([abs(p-q) for r in R for p,q in r['agree']]):.2f} apart;  smearing {np.mean([abs(p-q) for r in R for p,q in r['smear']]):.1f} dB apart")
main()
