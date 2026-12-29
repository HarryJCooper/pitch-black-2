"""Makes the chosen voice takes ready: trims silence, matches loudness, notes the lengths.
  python stealth/tools/fit_voices.py        reads voice/picks/KEY.flac, writes voice/ready/KEY.flac and seconds.json"""
import json,subprocess,numpy as np
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
V=Path(__file__).resolve().parents[1]/'voice';O=V/'ready';O.mkdir(exist_ok=True);sr=48000;lines=json.loads((V/'lines.json').read_text())
STAND=set(json.loads((V/'standins.json').read_text())) if (V/'standins.json').exists() else set() # lines still waiting for their real voice
WANT={'li':-19} # him a little louder, and a little clearer: he is who you follow
def do(k):
    f=V/f"{'stand' if k in STAND else 'picks'}/{k}.flac"
    if not f.exists():return k,None
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-af','aresample=48000,'+('asetrate=48000*.86,aresample=48000,atempo=1.08,' if lines[k][0]=='brute' else '')+('highpass=f=120,equalizer=f=250:t=q:w=1:g=-4,highshelf=f=1800:g=5,' if k in STAND else '')+('asetrate=48000*1.07,aresample=48000,atempo=.96,' if lines[k][0]=='moss' else '')+('equalizer=f=380:t=q:w=1:g=-2,highshelf=f=2000:g=3.5,' if lines[k][0]=='li' else '')+'highpass=f=65','-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).copy()
    h=480;e=np.sqrt((x[:len(x)//h*h].reshape(-1,h)**2).mean(1));top=np.percentile(e,95);on=np.where(e>top*.03)[0]
    a=max(0,on[0]*h-int(.03*sr));b=min(len(x),(on[-1]+1)*h+int(.12*sr));x=x[a:b]
    # Pauses longer than .55 s are shortened, so nobody trails off for ever.
    e=np.sqrt((x[:len(x)//h*h].reshape(-1,h)**2).mean(1));q=e<top*.03;out=[];run=0
    for i,s in enumerate(q):
        run=run+1 if s else 0
        if run<=55:out.append(x[i*h:(i+1)*h])
    x=np.concatenate(out);lo=e[e>top*.12];g=10**(WANT.get(lines[k][0],-20)/20)/np.sqrt((lo**2).mean());x=x*g
    x=np.tanh(x*1.0/.95)*.95 if abs(x).max()>.95 else x;n=int(.012*sr);x[:n]*=np.linspace(0,1,n);x[-n*4:]*=np.linspace(1,0,n*4)
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-c:a','flac','-sample_fmt','s16',O/f'{k}.flac'],input=x.astype(np.float32).tobytes(),check=True)
    return k,round(len(x)/sr,2)
with ThreadPoolExecutor(4) as p:got=dict(p.map(do,lines))
(O/'seconds.json').write_text(json.dumps({k:v for k,v in got.items() if v},indent=0));print(len(STAND),'stand-ins still in use;',sum(v is not None for v in got.values()),'of',len(lines),'ready; missing',[k for k,v in got.items() if v is None][:20])
