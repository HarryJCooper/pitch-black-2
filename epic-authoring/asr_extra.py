import pathlib,json,time,torch,whisper
torch.set_num_threads(2)
p=pathlib.Path('/tmp/pb2-epic-voice');m={x['id']:x for x in json.loads((p/'manifest.json').read_text())};model=whisper.load_model('tiny.en',device='cpu')
keys=['epal04','epal11','epaf21','epar04','epbr07','epbr10','epbr13','epbr09','epbr06','epbw13','epbc25','epc_h1','epc_b15','epc_t27','epc_b14'];rows=[]
while keys:
 for k in keys.copy():
  f=p/'takes'/f'{k}.wav'
  if not f.exists():continue
  r=model.transcribe(str(f),language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip();x={'id':k,'expected':m[k]['text'],'recognized':r};rows.append(x);print(x,flush=True);keys.remove(k)
  (p/'asr-extra.json').write_text(json.dumps(rows,indent=2))
 time.sleep(1)
