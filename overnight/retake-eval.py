"""Compare alternate takes, preserve original files, accept objectively better
prosody/word matches; machine flags remain human-audition candidates."""
import pathlib,json,sys,hashlib,contextlib,io,runpy,time
import torch,whisper
from shutil import copy2
torch.set_num_threads(2)
root=pathlib.Path(__file__).resolve().parent
src=pathlib.Path('/tmp/pb2-overnight-retakes');canonical=pathlib.Path('/tmp/pb2-overnight-voices');back=src/'originals';back.mkdir(exist_ok=True)
out=root/'retake-eval.json';report={r['id']:r for r in json.loads(out.read_text())} if out.exists() else {}
with contextlib.redirect_stdout(io.StringIO()):ns=runpy.run_path(str(root/'voice-quality.py'))
metrics,words,edit=ns['metrics'],ns['words'],ns['edit']
model=whisper.load_model('tiny.en',device='cpu')
rows=json.loads((root/'retake-lines.json').read_text())
asrp=root/'asr.json';old={r['id']:r for r in json.loads(asrp.read_text())}
def grade(row,m,text):
 n=len(words(row['text']));wer=edit(words(row['text']),words(text))/max(1,n)
 d=m['duration'];wpm=n/d*60
 direction=row['direction'].lower();urgent=any(x in direction for x in ['urgent','warning','immediate','sharp','brisk','quick','instruction','concise','prompt'])
 quiet=any(x in direction for x in ['quiet','hush','deliberate','hesitat','somber','sombre','intimate','grief','mourn','revelation','uncanny'])
 low=115 if urgent else 86 if quiet else 100
 hi=210 if urgent else 190 if quiet else 205
 score=45*wer+(.07*max(0,low-wpm)+.035*max(0,wpm-hi) if n>=4 else 0)+5*max(0,m['maxGap']-(.85 if quiet and not urgent else .52))
 if n<=3:
  score+=max(0,d-(1.25 if urgent else 1.7))*4
 if urgent and n<=8:score+=max(0,d-(n/2.25+.3))*4
 if d>max(15,n*.75+3):score+=20
 return {'score':round(score,3),'wer':wer,'wpm':wpm,**m}
deadline=time.time()+900
while time.time()<deadline:
 pending=[x for x in rows if x['id'] not in report]
 if not pending:break
 progress=False
 for row in pending:
  k=row['id'];p=src/(k+'.wav')
  if not p.exists():continue
  # Wait until file header/body is complete; generator writes per line.
  if time.time()-p.stat().st_mtime<1:continue
  original=canonical/(k+'.wav')
  if not original.exists():continue
  try: am=metrics(p);om=metrics(original)
  except Exception:continue
  text=model.transcribe(str(p),language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
  ag,og=grade(row,am,text),grade(row,om,old[k]['recognized'])
  choose=ag['score']+0.65<og['score'] and ag['wer']<=max(.15,og['wer']+.02)
  # If a short core cue is misheard, do not accept a different wrong cue;
  # mark for explicit adjudication or subsequent generation.
  if k in {'no_now','no_dodge','no_queen','nu_k_recognize','nu_k_radio'} and ag['wer']>.15:choose=False
  entry={'id':k,'oldRecognized':old[k]['recognized'],'newRecognized':text,'expected':row['text'],'old':og,'new':ag,'selected':'retake' if choose else 'original','extraDirection':row['extraDirection']}
  report[k]=entry
  if choose:
   copy2(original,back/original.name);copy2(p,original)
   old[k]={'id':k,'expected':row['text'],'recognized':text,'duration':round(am['duration'],3),'wer':round(ag['wer'],3),'sha256':hashlib.sha256(original.read_bytes()).hexdigest()}
   asrp.write_text(json.dumps(list(old.values()),indent=2,ensure_ascii=False)+'\n')
  out.write_text(json.dumps(list(report.values()),indent=2,ensure_ascii=False)+'\n');print(k,entry['selected'],og['score'],'->',ag['score'],text,flush=True);progress=True
 if not progress:time.sleep(.75)
print('done',len(report),'/',len(rows),'accepted',sum(r['selected']=='retake' for r in report.values()),flush=True)
