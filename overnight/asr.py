import pathlib,json,re,time,sys,hashlib,numpy as np,wave
import torch,whisper
torch.set_num_threads(2)
root=pathlib.Path(__file__).resolve().parent;source=pathlib.Path('/tmp/pb2-overnight-voices')
model=whisper.load_model('tiny.en',device='cpu')
out=root/'asr.json'
report={r['id']:r for r in json.loads(out.read_text())} if out.exists() else {}
def words(s):
 s=s.lower().replace('nine','9').replace('five','5').replace('two','2').replace('shaun','sean').replace('mega peeds','megapedes').replace('mega peds','megapedes')
 return re.findall(r"[a-z0-9]+",s)
def edit(a,b):
 p=list(range(len(b)+1))
 for i,x in enumerate(a,1):
  n=[i]
  for j,y in enumerate(b,1):n.append(min(n[j-1]+1,p[j]+1,p[j-1]+(x!=y)))
  p=n
 return p[-1]
deadline=time.time()+1800
while time.time()<deadline:
 rows=json.loads((root/'lines.json').read_text())
 todo=[]
 for row in rows:
  k=row['id'];p=source/(k+'.wav')
  if not p.exists() or not (source/(k+'.stamp')).exists():continue
  content=p.read_bytes();h=hashlib.sha256(content).hexdigest()
  if report.get(k,{}).get('sha256')!=h:todo.append((row,p,h))
 if not todo:
  if len(report)==len(rows):break
  time.sleep(1.5);continue
 for row,p,h in todo:
  k=row['id'];t=model.transcribe(str(p),language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
  with wave.open(str(p)) as w: d=w.getnframes()/w.getframerate()
  e=edit(words(row['text']),words(t))/max(1,len(words(row['text'])))
  r={'id':k,'expected':row['text'],'recognized':t,'duration':round(d,3),'wer':round(e,3),'sha256':h}
  report[k]=r;out.write_text(json.dumps(list(report.values()),indent=2));print(k,'seconds',round(d,2),'WER',round(e,2),t,flush=True)
print('finished',len(report),'/',len(rows))
