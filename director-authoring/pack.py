import pathlib,json,re,subprocess,hashlib,wave,collections,numpy as np
root=pathlib.Path(__file__).resolve().parent.parent; source=pathlib.Path('/tmp/pb2-director-voices')
base=pathlib.Path.home()/'Code/pitch-black-episode-2-dramatic-opening'
items=json.loads((root/'director-authoring/lines.json').read_text());asr={x['id']:x for x in json.loads((root/'director-authoring/asr.json').read_text())}
path=root/'data.js';s=(base/'data.js').read_text()
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);regpath=root/'rights/asset-register.json';reg=json.loads((base/'rights/asset-register.json').read_text())
assert len(idx)==842 and set(idx)==set(reg)
h=lambda a:hashlib.sha256(a).hexdigest()
manifest=[];rows={};groups=collections.defaultdict(list)
for row in items:groups[row['id'].split('_',1)[0]].append(row)
# The brief guidance/transition voices should not artificially hold the game.
# Trim ONLY the quiet middle of measured long silent spans in these specific
# lines. Deliberate dramatic breaths in testimony and narrative are preserved.
trim_ids={'da_near','db_near','dr_arcade_gate','da_f_gallery','da_r_gallery','dm_market_objective','dm_arcade_entry','dm_church_entry','dc_tunnel_hint','dc_ward_hint','dc_tower_hint','du_crypt_route','du_vault_route','db_rx2'}
tempo={'db_rx2':1.12,'dr_arcade_gate':1.12,'da_near':1.08}
for i,(prefix,group) in enumerate(sorted(groups.items()),start=24):
 pack=bytearray()
 for row in group:
  name=row['id'];key='v_'+name;wav=source/(name+'.wav');stamp=source/(name+'.stamp')
  assert stamp.read_text()==h(json.dumps(row,ensure_ascii=False,sort_keys=True).encode()),name
  rawsha=h(wav.read_bytes());assert asr[name]['sha256']==rawsha,name
  with wave.open(str(wav)) as f:
   rate=f.getframerate();channels=f.getnchannels();data=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').copy()
  assert rate==24000 and channels==1
  origframes=len(data);edits=[]
  if name in trim_ids:
   block=rate//50;count=len(data)//block;samples=data[:count*block].reshape(-1,block).astype(np.float32)/32768
   r=np.sqrt(np.mean(samples*samples,axis=1));silent=r<.005;spans=[];a=None
   for j,x in enumerate(np.r_[silent,False]):
    if x and a is None:a=j
    if not x and a is not None:
     if j-a>25 and a>4 and j<count-4:
      # preserve 0.32 seconds, distinguish quiet pause from word boundaries
      center=(a+j)//2;remove=(j-a-16)//2
      spans.append(((center-remove)*block,(center+remove)*block))
     a=None
   for lo,hi in reversed(spans):
    edits.append({'sourceStart':lo/rate,'quietRemovedSeconds':(hi-lo)/rate});data=np.r_[data[:lo],data[hi:]]
  speed=tempo.get(name,1.0)
  if speed!=1:
   pcm=subprocess.check_output(['ffmpeg','-v','error','-f','s16le','-ar',str(rate),'-ac','1','-i','pipe:0','-af','atempo='+str(speed),'-f','s16le','pipe:1'],input=data.astype('<i2').tobytes());data=np.frombuffer(pcm,dtype='<i2').copy()
  assert len(data)>rate*.2
  encoded=source/(name+'.flac')
  subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(rate),'-ac','1','-i','pipe:0','-map_metadata','-1','-c:a','flac','-compression_level','8',str(encoded)],input=data.astype('<i2').tobytes(),check=True)
  clip=encoded.read_bytes();frames=len(data)
  assert clip[:4]==b'fLaC' and int.from_bytes(clip[18:26],'big')&((1<<36)-1)==frames
  idx[key]=[i,len(pack),len(clip)]
  record={'class':'locally generated original Qwen dialogue','source_pack':i+1,'source_slice_sha256':rawsha,'rate':rate,'channels':channels,'frames':frames,'encoded_sha256':h(clip),'speaker':row['speaker'],'text':row['text'],'direction':row['direction'],'model_revision':'5c390979e4b93af5f2932f90742ca99c7dd04687','source':'director-authoring/render.py and exact lines.json, same bespoke original synthetic cast','quietSpanEdits':edits,'tempo':speed,'processedPCM_SHA256':h(data.astype('<i2').tobytes())}
  reg[key]=record;pack.extend(clip);rows[name]=[row['speaker'],row['text']]
  manifest.append({'id':name,'sourceSeconds':origframes/rate,'duration':frames/rate,'asr':asr[name]['recognized'],'asrWER':asr[name]['wer'],**record})
 (root/'audio'/f'scene{i+1}.flac').write_bytes(pack);print(prefix,'scene',i+1,len(group),'voices',len(pack),'bytes',flush=True)
regpath.write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n')
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):];s+='\n// Original rehearsed Director’s Cut voices; indexed per chapter group.\nObject.assign(PB.lines, '+json.dumps(rows,ensure_ascii=False)+');\n';path.write_text(s)
(root/'director-authoring/voice-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print('new voices',len(rows),'total asset register',len(idx))
