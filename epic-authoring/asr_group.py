import pathlib,json,time, re, wave,torch,whisper,sys
torch.set_num_threads(2)
root=pathlib.Path('/tmp/pb2-epic-voice'); model=whisper.load_model('tiny.en',device='cpu')
def norm(s):return re.findall(r"[a-z0-9]+(?:'[a-z]+)?",s.lower().replace('’',"'"))
def lev(a,b):
 dp=list(range(len(b)+1))
 for i,x in enumerate(a,1):
  nd=[i]
  for j,y in enumerate(b,1):nd.append(min(dp[j]+1,nd[j-1]+1,dp[j-1]+(x!=y)))
  dp=nd
 return dp[-1]
def critical(x):
 return bool(re.search(r'choice|instruction|tutorial|precise|guid|correction|warning|teach|mechanic|rules|explain|controls|password|option|hint|tell|feedback',x['intent'],re.I) or re.search(r'\b(?:left|right|middle|centre|center|hold|release|press|listen|choose|choice|password|switch)\b',x['text'],re.I))
group=sys.argv[1];out=root/('asr-'+group+'.json');receipt={x['id']:x for x in json.loads(out.read_text())} if out.exists() else {}
while True:
 mf=root/'manifest.json'
 try:items=[x for x in json.loads(mf.read_text()) if x['id'][2]==group]
 except Exception:time.sleep(1);continue
 todo=[]
 for x in items:
  f=root/'takes'/(x['id']+'.wav')
  if f.exists() and x['id'] not in receipt:
   with wave.open(str(f)) as w:d=w.getnframes()/w.getframerate()
   rate=len(x['text'].split())/d
   if critical(x) or (d>3 and rate<.9) or rate>4.8:todo.append((x,f,d,rate))
 if not todo:
  if (root/'stop_after_current').exists() and all((root/'takes'/(x['id']+'.wav')).exists() for x in items):break
  time.sleep(2);continue
 for x,f,d,rate in todo:
  exp=x['text'];r=model.transcribe(str(f),language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
  k=x['id'];row={'id':k,'intent':x['intent'],'expected':exp,'recognized':r,'duration_s':round(d,2),'words_per_s':round(rate,2),'wer':round(lev(norm(exp),norm(r))/max(1,len(norm(exp))),3)}
  receipt[k]=row; print(row,flush=True);out.write_text(json.dumps(list(receipt.values()),indent=2))
