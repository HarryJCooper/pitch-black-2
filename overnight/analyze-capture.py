"""Objective analysis of an actual game-generated stereo PCM capture.
No theoretical score, no subjective listening claims. Chunked external I/O."""
from pathlib import Path
import json,sys,numpy as np,math,collections
pcm=Path(sys.argv[1]);meta=Path(sys.argv[2]);out=Path(sys.argv[3])
m=json.loads(meta.read_text());rate=m['rate'];ch=m['ch']
assert ch==2 and m['finished'] and pcm.stat().st_size==m['frames']*4
a=np.memmap(pcm,dtype='<i2',mode='r',shape=(m['frames'],2))
intervals=[]
for row in m['history']:
 if row.get('scene',-1)<0:continue
 if intervals and intervals[-1]['scene']==row['scene']:continue
 intervals.append(dict(scene=row['scene'],chapter=row.get('chapter'),t=row['t']))
def db(v):return 20*math.log10(max(float(v),1e-9))
report=[];fullpeak=0;fullsum=0;fullcount=0
for i,r in enumerate(intervals):
 start=max(0,round(r['t']*rate));end=min(m['frames'],round(intervals[i+1]['t']*rate) if i+1<len(intervals) else m['frames'])
 levels=[];peaks=[];corr=[];centroid=[];low=[]
 for j in range(start,end,rate):
  v=np.array(a[j:min(end,j+rate)],dtype=np.float32)/32768
  if len(v)<rate//4:continue
  rms=np.sqrt(np.mean(v*v));peak=np.max(np.abs(v));levels.append(db(rms));peaks.append(float(peak));fullpeak=max(fullpeak,peak);fullsum+=float(np.sum(v*v));fullcount+=v.size
  if rms>.001:
   x=v[:,0]-np.mean(v[:,0]);y=v[:,1]-np.mean(v[:,1]);den=np.linalg.norm(x)*np.linalg.norm(y)
   if den>1e-5:corr.append(float(np.dot(x,y)/den))
   if (j-start)//rate%5==0:
    w=v[:8192].mean(1);w=w*np.hanning(len(w));spec=abs(np.fft.rfft(w));freq=np.fft.rfftfreq(len(w),1/rate)
    if spec.sum()>0:centroid.append(float(np.sum(freq*spec)/spec.sum()))
 if not levels:continue
 runs=0;maxrun=0
 for x in levels:
  runs=runs+1 if x<-50 else 0;maxrun=max(maxrun,runs)
 z=np.percentile(levels,[10,50,90]);report.append({**r,'seconds':round((end-start)/rate,2),'rmsP10dB':round(float(z[0]),2),'rmsMedianDb':round(float(z[1]),2),'rmsP90dB':round(float(z[2]),2),'dynamicP10P90Db':round(float(z[2]-z[0]),2),'peakDbFS':round(db(max(peaks)),2),'quietBelow50dBSeconds':sum(x<-50 for x in levels),'longestQuietRunSeconds':maxrun,'medianStereoCorrelation':round(float(np.median(corr)),3) if corr else None,'medianSpectralCentroidHz':round(float(np.median(centroid))) if centroid else None})
 print(r['scene'],r.get('chapter'),report[-1]['seconds'],report[-1]['rmsMedianDb'],report[-1]['dynamicP10P90Db'],report[-1]['longestQuietRunSeconds'],flush=True)
out.write_text(json.dumps({'duration':m['frames']/rate,'peakDbFS':db(fullpeak),'rmsDbFS':db(np.sqrt(fullsum/fullcount)),'scenes':report},indent=2))
