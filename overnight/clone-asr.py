from pathlib import Path
import json,whisper,torch,re
torch.set_num_threads(2)
root=Path(__file__).resolve().parent;rows=json.loads((root/'clone-audition.json').read_text());m=whisper.load_model('tiny.en',device='cpu')
def words(t):return re.findall(r"\w+",t.lower().replace('’',"'").replace("'",""))
for r in rows:
 r['candidateRecognized']=m.transcribe(r['candidate'],language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
 r['referenceRecognized']=m.transcribe(str(Path('/tmp/pb2-tts/takes')/(r['anchor']+'.wav')),language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
 print(r['id'],r['candidateRecognized'],'| reference:',r['referenceRecognized'],flush=True)
(root/'clone-audition-asr.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
