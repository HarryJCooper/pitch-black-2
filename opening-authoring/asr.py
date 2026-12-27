import pathlib,json,torch,whisper,re
torch.set_num_threads(2)
dir=pathlib.Path(__file__).resolve().parent
items=json.loads((dir/'lines.json').read_text()); model=whisper.load_model('tiny.en',device='cpu'); report=[]
for k,sp,text,style in items:
 f=pathlib.Path('/tmp/pb2-opening-takes')/(k+'.wav');actual=model.transcribe(str(f),language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip()
 result={'id':k,'expected':text,'asr':actual};report.append(result);print(result,flush=True)
(dir/'asr.json').write_text(json.dumps(report,indent=2))
