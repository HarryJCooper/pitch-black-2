"""Local, reproducible voice-quality triage; ASR is not subjective acting or
proof of exact words. Keep explicit evidence and retake high-impact outliers."""
from pathlib import Path
import numpy as np,json,wave,re,hashlib
root=Path(__file__).resolve().parent
source=Path('/tmp/pb2-overnight-voices')
manifest=json.loads((root/'lines.json').read_text())
asr={r['id']:r for r in json.loads((root/'asr.json').read_text())}
def metrics(p):
 with wave.open(str(p)) as f:
  sr=f.getframerate(); a=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768
 n=sr//50;x=a[:len(a)//n*n].reshape(-1,n)
 rms=np.sqrt(np.mean(x*x,axis=1))
 # Distinguish genuine quiet pauses from low level syllables.
 q=rms<.0055;spans=[];a0=None
 for i,b in enumerate(np.r_[q,False]):
  if b and a0 is None:a0=i
  if not b and a0 is not None:
   if a0>3 and i<len(q)-3 and i-a0>=15:spans.append((a0/50,(i-a0)/50))
   a0=None
 return {'duration':len(a)/sr,'peak':float(np.max(abs(a))),'rms':float(np.sqrt(np.mean(a*a))),'gaps':spans,'maxGap':max((x[1] for x in spans),default=0),'quietSeconds':sum(x[1] for x in spans)}
def words(s):
 s=s.lower().replace('’',"'").replace('alright','all right').replace('authorized','authorised').replace('unauthorized','unauthorised').replace('shaun','sean').replace('megapedes','mega peeds').replace('mega peds','mega peeds').replace('dusklight','dusk light').replace('dustglight','dusk light')
 for original,replacement in [('force nine','force 9'),('force  nine','force 9'),('platform four','platform 4'),('one bell','1 bell'),('two bells','2 bells'),('three bells','3 bells')]:s=s.replace(original,replacement)
 s=s.replace("'","")
 return re.findall(r'[a-z0-9]+',s)
def edit(a,b):
 p=list(range(len(b)+1))
 for i,x in enumerate(a,1):
  n=[i]
  for j,y in enumerate(b,1):n.append(min(n[j-1]+1,p[j]+1,p[j-1]+(x!=y)))
  p=n
 return p[-1]
report=[]
for row in manifest:
 k=row['id'];p=source/(k+'.wav')
 if not p.exists() or k not in asr:continue
 m=metrics(p);n=len(words(row['text']));wpm=n/m['duration']*60
 et=words(row['text']);rt=words(asr[k]['recognized'])
 wer=edit(et,rt)/max(1,n)
 direction=row['direction'].lower()
 quiet=any(x in direction for x in ['quiet','hush','deliberate','hesitat','somber','sombre','intimate','grief','mourn','revelation','uncanny'])
 urgent=any(x in direction for x in ['urgent','warning','immediate','sharp','brisk','quick','instruction','concise','prompt'])
 min_wpm=100 if urgent else 75 if quiet else 90
 severity=(max(0,wer-.05)*40+max(0,min_wpm-wpm)*.13+max(0,m['maxGap']-(.85 if quiet and not urgent else .55))*5)
 if urgent and n<=8 and m['duration']>4:severity+=8
 if n>=8 and wpm>225:severity+=(wpm-225)*.035
 if k in {'no_dodge','no_now','no_queen','na_f13','nm_arcade_arrival','nb_r04','nb_r05','nb_r06'}:severity+=12
 report.append({'id':k,'speaker':row['speaker'],'text':row['text'],'recognized':asr[k]['recognized'],'normalizedWER':wer,'wpm':round(wpm,1),'severity':round(severity,2),'urgent':urgent,'quiet':quiet,**m})
report.sort(key=lambda x:x['severity'],reverse=True)
(root/'voice-quality.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
for r in report[:35]:print(r['id'],round(r['severity'],1),r['normalizedWER'],r['wpm'],round(r['maxGap'],2),r['recognized'][:100])
