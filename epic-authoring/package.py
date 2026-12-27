import pathlib,subprocess,json,hashlib,wave,math,statistics,concurrent.futures,numpy as np
root=pathlib.Path('/tmp/pb2-epic-voice');manifests=pathlib.Path.home()/'Code/pitch-black-episode-2-epic/epic-manifests';out=root/'delivery';out.mkdir(exist_ok=True)
items=[];groups={}
for f in sorted(manifests.glob('*-lines.json')):
 g=json.loads(f.read_text());groups[f.name.split('-')[0]]=g;items.extend(g)
assert len(set(x['id'] for x in items))==len(items)
def enc(x):
 k=x['id']; wav=root/'takes'/(k+'.wav'); mp=root/'mp3'/(k+'.mp3');assert wav.exists(),k
 if not mp.exists() or mp.stat().st_mtime<wav.stat().st_mtime:subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-ac','1','-ar','24000','-c:a','libmp3lame','-b:a','56k',str(mp)],check=True)
 with wave.open(str(wav)) as w:rate=w.getframerate();n=w.getnframes();a=np.frombuffer(w.readframes(n),dtype='<i2').astype(np.float32)/32768
 p=float(np.max(np.abs(a)));r=float(np.sqrt(np.mean(a*a)));assert np.isfinite(a).all() and .003<p<.95
 raw=mp.read_bytes();decoded=subprocess.run(['ffmpeg','-loglevel','error','-f','mp3','-i','pipe:0','-f','s16le','-ac','1','-ar','24000','pipe:1'],input=raw,capture_output=True); assert decoded.returncode==0 and decoded.stdout and not decoded.stderr,k
 return k,raw,{'duration_s':round(n/rate,3),'rms_dbfs':round(20*math.log10(r),2),'peak_dbfs':round(20*math.log10(p),2),'clipped_samples':int((np.abs(a)>=.999).sum()),'decoded_sample_count':len(decoded.stdout)//2,'sha256':hashlib.sha256(raw).hexdigest()}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool: encoded={k:(raw,q) for k,raw,q in pool.map(enc,items)}
packmeta={};line_map={};idx={};quality={}
for group, lines in groups.items():
 pack_id=16+ord(group)-ord('a');name=f'scene{pack_id+1}.mp3';b=bytearray()
 for x in lines:
  k=x['id'];raw,q=encoded[k];idx['v_'+k]=[pack_id,len(b),len(raw)];b.extend(raw);line_map[k]=[x['speaker'],x['text']];quality[k]=q
 (out/name).write_bytes(b);packmeta[name]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'clip_count':len(lines)}
receipt={'model':'mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit','revision':'5c390979e4b93af5f2932f90742ca99c7dd04687','count':len(items),'roles':sorted(set(x['speaker'] for x in items)),'total_duration_s':round(sum(x['duration_s'] for x in quality.values()),2),'total_bytes':sum(x['bytes'] for x in packmeta.values()),'median_rms_dbfs':statistics.median(x['rms_dbfs'] for x in quality.values()),'max_peak_dbfs':max(x['peak_dbfs'] for x in quality.values()),'pcm_clipped_samples':sum(x['clipped_samples'] for x in quality.values()),'clip_quality':quality,'packs':packmeta,'lines':line_map,'index':idx}
(out/'epic-voice-manifest.json').write_text(json.dumps(receipt,indent=2));print({k:v for k,v in receipt.items() if k not in ('clip_quality','lines','index')})
