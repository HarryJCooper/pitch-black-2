import pathlib,json,time,torch,whisper
torch.set_num_threads(2);p=pathlib.Path('/tmp/pb2-epic-voice');m={x['id']:x for x in json.loads((p/'manifest.json').read_text())};model=whisper.load_model('tiny.en',device='cpu')
keys='epc_t31 epaf20 epaf11 epaf22 epal24 epbw06 epbr10 epd23 epd44 epd08 epd12 epd17 epd22 epd27'.split();rows=[];deadline=time.time()+200
while keys and time.time()<deadline:
 for k in keys.copy():
  f=p/'takes'/(k+('.wav' if k=='epc_t31' else '.retry.wav'))
  if not f.exists():continue
  r=model.transcribe(str(f),language='en',fp16=False,temperature=0,condition_on_previous_text=False)['text'].strip();row={'id':k,'expected':m[k]['text'],'recognized':r};print(row,flush=True);rows.append(row);keys.remove(k);(p/'asr-retake.json').write_text(json.dumps(rows,indent=2))
 time.sleep(.5)
print('PENDING',keys,flush=True)
