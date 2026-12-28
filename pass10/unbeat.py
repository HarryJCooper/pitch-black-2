"""Two backgrounds had a faint beat of their own: thin lines at every multiple of 10 Hz, so the sound was like itself
100 ms later, which an ear takes for an echo. This evens them out.
The tower's wind had little else in it, so that one is made again, in the same length and as loud: a low push and a breathy top
that swell together.
Run it, then pass10/pack.py. Reads and writes the game's own sounds."""
import hashlib,json,re,subprocess
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];s=(R/'data.js').read_text();O=R/'output/airs';O.mkdir(parents=True,exist_ok=True)
idx=json.loads(list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1][1]);reg=json.loads((R/'rights/asset-register.json').read_text());rows=[];rng=np.random.default_rng(10)
def band(N,lo,hi):
    f=np.fft.rfftfreq(N,1/48000);g=np.exp(-.5*(np.log(np.maximum(f,1)/np.sqrt(lo*hi))/(.6*np.log(hi/lo)))**4);y=np.fft.irfft(g*(rng.standard_normal(len(f))+1j*rng.standard_normal(len(f)))/np.sqrt(np.maximum(f,lo)),N);return y/y.std()
def wind(N):
    t=2*np.pi*np.arange(N)/N;swell=.5+.25*np.sin(t)+.16*np.sin(3*t+1)+.09*np.sin(7*t+2.2);return band(N,70,240)*.3*(.35+.65*swell)+band(N,300,900)*.5*swell**1.6+band(N,1200,3200)*.14*swell**2.4
def heard(x):
    f=np.maximum(np.fft.rfftfreq(len(x),1/48000),1)**2;return np.fft.irfft(np.fft.rfft(x)*1.2589*12194**2*f**2/((f+20.6**2)*np.sqrt((f+107.7**2)*(f+737.9**2))*(f+12194**2)),len(x)).std()
LOOPS={k:float(v) for k,v in re.findall(r'"(lw_market|ep_wind_tower)"\]?\s*[:=]\s*(\d+\.\d+)',s)}
for n in('lw_market','ep_wind_tower'):
    p,o,l=idx[n];b=(R/f'audio/scene{p+1}.flac').read_bytes()[o:o+l];row=reg[n]
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-f','s16le','-'],input=b,capture_output=True,check=True).stdout,'<i2')/32768;N=len(x)
    X=np.fft.rfft(x);hz=np.fft.rfftfreq(N,1/48000);on=hz>100
    for _ in range(3):      # the same shape repeats every 40 Hz up the spectrum: measure it, and take it out
        m=np.abs(X)**2;W=m/(np.convolve(m,np.ones(3001)/3001,'same')+1e-20);b=np.floor(hz%40/.25).astype(int);use=on&(hz<12000)
        shape=np.bincount(b[use],W[use],160)/np.bincount(b[use],minlength=160);X[on]/=np.sqrt(shape[b[on]])
    L=round(LOOPS[n]*48000)
    y=np.resize(wind(L),N) if n=='ep_wind_tower' else np.fft.irfft(X,N)
    f=N-L;up=np.linspace(0,1,f);y[:f]=y[:f]*up+y[L:]*(1-up)      # the loop turns at L, so its end has to run into its start
    y*=heard(x)/heard(y);q=np.rint(np.clip(y,-1,1)*32767).astype('<i2')
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar','48000','-ac','1','-i','-','-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8',str(O/f'{n}.flac')],input=q.tobytes(),check=True)
    rows.append({k:v for k,v in row.items() if k!='source_pack'}|{'id':n,'encoded_sha256':hashlib.sha256((O/f'{n}.flac').read_bytes()).hexdigest(),'processedPCM_SHA256':hashlib.sha256(q.tobytes()).hexdigest(),'edited_by':'pass10/unbeat.py'}|({'class':'original composition or procedural nonmusical SFX','source':'Original synthesis from noise; no recording used','license':'Original work','made_by':'pass10/unbeat.py'} if n=='ep_wind_tower' else {}));print(n,'peak',round(float(abs(y).max()),2),'was',round(float(abs(x).max()),2),'loop',LOOPS[n],'seam step',round(float(abs(y[L-1]-y[0])/y.std()),2))
(O/'manifest.json').write_text(json.dumps(rows,indent=1)+'\n')
