"""Refine three bandwidth-imbalanced, already commercially cleared chain cues from the
immutable Director pack; preserve sample durations and original sonic material.
Add short original nonmusical mechanical resonances, control peaks.
Re-run after pack.py+append-sfx.py. No external fetch/music/paid service."""
from pathlib import Path
from scipy.signal import butter,sosfilt
import numpy as np,subprocess,hashlib,json,re
root=Path(__file__).resolve().parent.parent;base=Path.home()/'Code/pitch-black-episode-2-directors-cut'
index=lambda p:json.loads(re.findall(r'PB.index = (\{.*?\});',p.read_text(),re.S)[-1])
h=lambda x:hashlib.sha256(x).hexdigest()
before=index(base/'data.js');base_reg=json.loads((base/'rights/asset-register.json').read_text())
p=root/'data.js';s=p.read_text();m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1])
rpath=root/'rights/asset-register.json';reg=json.loads(rpath.read_text());receipts={};packWrites={}
rms=lambda x:float(np.sqrt(np.mean(x*x)))
db=lambda v:round(20*np.log10(max(1e-12,v)),2)
for j,(key,target,peak,events) in enumerate([
 ('grab',.105,.52,[(.025,.65),(.18,.42),(.43,.55),(.64,.75),(.91,.46)]),
 ('chain',.060,.42,[(.07,.65),(.29,.42),(.62,.60),(.89,.44),(1.20,.72),(1.47,.44)]),
 ('rattle',.085,.48,[(.026,.95),(.183,.73),(.31,.34)])]):
 old=base_reg[key];pack,off,length=before[key];filename=f'scene{pack+1}.flac';rawpack=(base/'audio'/filename).read_bytes()
 source=rawpack[off:off+length];assert h(source)==old['encoded_sha256']
 R=old['rate'];x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-f','flac','-i','pipe:0','-f','f32le','-ac','1','-ar',str(R),'pipe:1'],input=source,stdout=subprocess.PIPE,check=True).stdout,dtype='<f4').astype(np.float64)
 t=np.arange(len(x))/R;rng=np.random.default_rng(260127+j)
 # Full-band original cue contains brittle top end. Its <=6kHz energy
 # was much quieter than other hazard sounds; retain bright transient
 # signature and give it audible midrange body without explosive peaks.
 a=.22*np.tanh((x-np.mean(x))*target/(max(rms(x),1e-10)*.47))
 # A continuous granular scrape provides audible contact below 6kHz,
 # not merely louder ultrahigh transients. The grab tightens, while
 # the handled chain has a more spaced and loose gait.
 mid=sosfilt(butter(2,[380,3900],btype='bandpass',fs=R,output='sos'),rng.standard_normal(len(x)))
 shape=(.30+.70*np.sin(np.pi*np.clip(t/(len(x)/R),0,1))**.7)*(.74+.26*np.sin(2*np.pi*(3.2 if key=='grab' else 2.0)*t)**2)
 a+=(.115 if key=='grab' else .048 if key=='rattle' else .060)*shape*mid/max(rms(mid),1e-10)
 for at,g in events:
  z=t-at;u=np.maximum(z,0);mask=(z>=0)&(z<.23)
  noise=sosfilt(butter(2,[540,7800],btype='bandpass',fs=R,output='sos'),rng.standard_normal(len(x)))
  modes=[(423,.037,.58),(886,.025,.30),(1645,.016,.24),(3242,.012,.12)] if key=='rattle' else [(296,.085,.46),(672,.056,.27),(1773,.038,.22),(3651,.019,.11)]
  metal=sum(w*np.sin(2*np.pi*f*u)*np.exp(-u/k) for f,k,w in modes)
  a+=g*(.37 if key=='grab' else .34 if key=='rattle' else .23)*mask*np.minimum(1,u/.002)*(metal+noise*np.exp(-u/.025)*.36)
 a*=np.minimum(1,t/.008)*np.minimum(1,(len(x)/R-t)/.055)
 a-=a.mean();lo,hi=0.,20.
 for _ in range(25):
  k=(lo+hi)/2;b=peak*np.tanh(a*k/peak)
  if rms(b)<target:lo=k
  else:hi=k
 a=peak*np.tanh(a*(lo+hi)/2/peak)
 assert len(a)==old['frames'] and db(rms(a))>=(-25 if key=='grab' else -31) and np.max(np.abs(a))<=peak+.001
 pcm=np.rint(a*32767).astype('<i2').tobytes();tmp=Path('/tmp/pb2-night-'+key+'-refined.flac')
 subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','1','-i','pipe:0','-map_metadata','-1','-c:a','flac','-compression_level','8',str(tmp)],input=pcm,check=True);new=tmp.read_bytes()
 pindex,currentOff,currentLength=idx[key];currentPack=packWrites.get(pack,rawpack)
 assert pindex==pack and currentLength==length and h(currentPack[currentOff:currentOff+length])==h(source),'run after baseline-index pack'
 off=currentOff
 delta=len(new)-length
 for k,(q,z,n) in list(idx.items()):
  if q==pack and z>off:idx[k]=[q,z+delta,n]
 idx[key]=[pack,off,len(new)];packWrites[pack]=currentPack[:off]+new+currentPack[off+length:]
 reg[key]={**old,'class':'commercial-cleared CC0 chain with original procedural Foley and dynamics','processing':'overnight/refine-sfx.py - controlled gain plus deterministic original metallic mechanical impulses','priorEncodedSHA256':h(source),'encoded_sha256':h(new),'processedPCM_SHA256':h(pcm)}
 band=lambda v:db(rms(sosfilt(butter(4,6000,fs=R,output='sos'),v)))
 assert band(a)>=(-27 if key=='grab' else -31),(key,band(a))
 receipts[key]={'before':{'rmsDb':db(rms(x)),'peakDb':db(np.max(np.abs(x))),'below6kRmsDb':band(x)},'after':{'rmsDb':db(rms(a)),'peakDb':db(np.max(np.abs(a))),'below6kRmsDb':band(a)},'duration':len(a)/R,'sourceHash':h(source),'refinedHash':h(new),'class':reg[key]['class']}
for pack,raw in packWrites.items():(root/'audio'/f'scene{pack+1}.flac').write_bytes(raw)
p.write_text(s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]);rpath.write_text(json.dumps(reg,ensure_ascii=False,indent=2)+'\n')
(root/'overnight/chain-refinement.json').write_text(json.dumps(receipts,indent=2)+'\n');print(receipts)
