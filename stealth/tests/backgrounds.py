'''Room backgrounds in dB(A), set by the old man's ordinary line at 1 m = 58. These go into BED in site/world.js.  python3 backgrounds.py DIR'''
import numpy as np,subprocess,json,sys
D=sys.argv[1]
sr=48000;x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',D+'/bg.wav','-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2).astype(float)
def aw(x,flat=False):
    X=np.fft.rfft(x,axis=0);f=np.fft.rfftfreq(len(x),1/sr)+1e-9;w=1.2589*12194**2*f**4/((f**2+20.6**2)*np.sqrt((f**2+107.7**2)*(f**2+737.9**2))*(f**2+12194**2));return np.fft.irfft(X*w[:,None],len(x),axis=0)
def L(y):return 10*np.log10((y**2).mean()+1e-15)
def band(y,f):
    X=np.fft.rfft(y,axis=0);q=np.fft.rfftfreq(len(y),1/sr);X[(q<f/2**.5)|(q>f*2**.5)]=0;return np.fft.irfft(X,len(y),axis=0)
off=None
NM=json.loads([l for l in open(D+'/bg.txt') if l.startswith('NAMES')][0][6:])
for e in json.load(open(D+'/bg.json')):
    if 'level' not in e:continue
    e['title']=NM[e['level']]
    a=x[int(e['start']*sr):int((e['start']+e['len'])*sr)]
    if e['title'].startswith('cal'):
        y=aw(a);m=np.convolve((y**2).mean(1),np.ones(4800)/4800,'same');on=m>m.max()*.03;off=58-10*np.log10(m[on].mean());print('offset',round(off,1));continue
    if e['title'].startswith('bg'):
        s=a[3*sr:9*sr];y=aw(s);p=10*np.log10(np.array([(y[k:k+6000]**2).mean() for k in range(0,len(y)-6000,6000)])+1e-15);C=[L(band(s,f))+off for f in(63,125,250,500,1000,2000,4000)]
        print(f"{e['title'][3:]:26s} {L(y)+off:5.1f} dBA, quietest {np.percentile(p,10)+off:5.1f}, loudest {p.max()+off:5.1f} | "+' '.join('%4.0f'%c for c in C))
