from pathlib import Path
import re,json,subprocess,numpy as np
root=Path('/tmp/pb2-night-pass6-runtime');s=(root/'data.js').read_text()
idx=json.loads(list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1][1])
names=['step'+str(i) for i in range(5)]+['step0_var'+str(i) for i in range(1,4)]+['boot0','lw_grit','lw_grit_var1','lw_grit_var2','slap0','slap1','slap2','lw_market_rustle','lw_cart','ns_pipe_drip','drip0','drip1','lw_drip','ns3_wheel_ratchet','ns3_shutter_slide','ns_memory_metal','ns_wind_shear','cloth','quad','lw_vault','lw_crypt']
def decode(n):
 p,o,l=idx[n]
 with (root/'audio'/f'scene{p+1}.flac').open('rb') as f:f.seek(o);d=f.read(l)
 a=subprocess.run(['ffmpeg','-v','error','-i','pipe:0','-ar','48000','-ac','1','-f','f32le','pipe:1'],input=d,stdout=subprocess.PIPE,check=True)
 return np.frombuffer(a.stdout,dtype='<f4')
def db(x):return round(20*np.log10(max(x,1e-8)),2)
def metrics(a):
 rms=np.sqrt(np.mean(a*a));peak=max(abs(a));f=np.fft.rfftfreq(len(a),1/48000);p=abs(np.fft.rfft(a*np.hanning(len(a))))**2;P=sum(p)
 frame=240;levels=[np.sqrt(np.mean(a[i:i+frame]**2)) for i in range(0,len(a),frame)]
 onset=next((i for i,x in enumerate(levels) if x>max(levels)*.1),None)
 return dict(ms=round(len(a)/48,2),rms=db(rms),peak=db(peak),onset_ms=onset*5 if onset is not None else None,centroid_hz=round(sum(f*p)/P),bands_pct=[round(sum(p[(f>=l)&(f<h)])/P*100,2) for l,h in [(0,250),(250,1000),(1000,4000),(4000,6000),(6000,24001)]])
if __name__=='__main__':
 rows={n:metrics(decode(n)) for n in names};Path('audit.json').write_text(json.dumps(rows,indent=2,default=float));print(*[(n,rows[n]) for n in names],sep='\n')
