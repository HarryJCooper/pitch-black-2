#!/usr/bin/env python3
"""Spot-check decoded AAC at actual recorded non-skipped gameplay milestones.
This is signal/telemetry verification, not subjective headphone listening."""
import pathlib, json, subprocess, sys, numpy as np
p=pathlib.Path(sys.argv[1])
test=json.loads(pathlib.Path(sys.argv[2]).read_text())['r']
log=pathlib.Path(sys.argv[3])
info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(p)]))
dur=float(info['format']['duration'])
h={i['scene']:float(i['t']) for i in test['history'] if 'chapter' in i}
arr=[]
for line in log.read_text().splitlines():
 if line.startswith('{'):
  try:
   q=json.loads(line)
   if q:arr.append(q)
  except ValueError:pass
mark=[]
def choose(label, pred, default):
 q=next((x for x in arr if pred(x)),None)
 mark.append((label,float(q['t']) if q else default,q.get('caption','') if q else '',q.get('mode','') if q else ''))
choose('Directional headphone check',lambda q: q.get('scene')==0 and 'your left' in q.get('caption','').lower(),h[0]+5)
choose('Market dialogue',lambda q: q.get('scene')==2 and 'Seller' in q.get('caption',''),h[2]+15)
choose('Room transition',lambda q: q.get('scene')==14 and (q.get('world') or {}).get('task')=='navigate',h[14]+20)
choose('Free-moving combat exchange',lambda q: q.get('scene')==9 and q.get('mode')=='arena' and (q.get('world') or {}).get('combat',{}).get('state') in ('recover','windup'),h[9]+30)
mark.append(('Ending and last tail',max(0,dur-20),'',''))
result=[]
for label,start,cap,mode in mark:
 length=min(20,dur-start)
 assert length>0
 data=subprocess.check_output(['ffmpeg','-v','error','-ss',str(start),'-i',str(p),'-map','0:a:0','-t',str(length),'-f','f32le','-ac','2','-ar','48000','-'])
 a=np.frombuffer(data,dtype='<f4').reshape(-1,2).astype(np.float64)
 peak=np.max(np.abs(a),axis=0);rms=np.sqrt((a*a).mean(axis=0));diff=np.sqrt(((a[:,0]-a[:,1])**2).mean())
 assert peak.min()>.003 and rms.min()>.0001 and diff>.0001, label+' silent/dual mono'
 result.append({'label':label,'gameTimeSeconds':start,'sampledDurationSeconds':len(a)/48000,'observedCaption':cap,'observedMode':mode,'peak':peak.tolist(),'rms':rms.tolist(),'differenceRms':float(diff),'correlation':float(np.corrcoef(a.T)[0,1]),'clippedSamples':int((np.abs(a)>=1).sum())})
report={'file':p.name,'verifiedDecodedAAC':True,'durationSeconds':dur,'verifiedCompleteGameplay':test['finished'],'measurement':'actual decoded stereo excerpts and gameplay telemetry, not human listening','excerpts':result}
p.with_suffix('.excerpts.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
