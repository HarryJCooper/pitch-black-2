"""Evens out how loud each spoken line feels. The takes were all peak-levelled, which left up to 17 dB between
them. Moves each line 70% of the way to the common level, so a whisper is still softer than a shout.
Rerun after changing any voice clip; it replaces its own block in data.js."""
import json,re,subprocess,numpy as np,collections
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
R=Path(__file__).resolve().parent.parent;D=R/'data.js';s=re.sub(r'\n// voice levels\n.*?\n// end voice levels\n','',D.read_text(),flags=re.S)
idx=json.loads(re.findall(r'PB.index = (\{.*?\});',s,re.S)[-1]);REF=-23.7
def level(n):
    i,o,l=idx[n]
    with open(R/f'audio/scene{i+1}.flac','rb') as f:f.seek(o);b=f.read(l)
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar','24000','-'],input=b,capture_output=True,check=True).stdout,'<f4')
    X=np.fft.rfft(x);f=np.maximum(np.fft.rfftfreq(len(x),1/24000),1)**2
    y=np.fft.irfft(X*1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2)),len(x));k=len(y)//480*480
    return n[2:],float(np.percentile(10*np.log10((y[:k].reshape(-1,480)**2).mean(1)+1e-9),75))
with ThreadPoolExecutor(8) as p: L=dict(p.map(level,[n for n in idx if n.startswith('v_')]))
trim={n:round(10**(float(np.clip(-.7*(l-REF),-3.5,8))/20),2) for n,l in L.items()};trim={n:t for n,t in trim.items() if abs(t-1)>.04}
D.write_text(s+'\n// voice levels\nPB.voiceTrim='+json.dumps(trim,separators=(',',':'))+';\n// end voice levels\n')
a=np.array(list(L.values()));b=np.array([l+20*np.log10(trim.get(n,1)) for n,l in L.items()])
print(len(L),'lines; spread (5-95%) before',round(np.ptp(np.percentile(a,[5,95])),1),'dB, after',round(np.ptp(np.percentile(b,[5,95])),1),'dB; quietest after',round(b.min(),1),'loudest',round(b.max(),1))
