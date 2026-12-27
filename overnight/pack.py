import pathlib,json,re,subprocess,hashlib,wave,collections,numpy as np
root=pathlib.Path(__file__).resolve().parent.parent; source=pathlib.Path('/tmp/pb2-overnight-voices')
base=pathlib.Path.home()/'Code/pitch-black-episode-2-directors-cut'
items=json.loads((root/'overnight/lines.json').read_text());asr={x['id']:x for x in json.loads((root/'overnight/asr.json').read_text())}
path=root/'data.js';s=(base/'data.js').read_text()
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);regpath=root/'rights/asset-register.json';reg=json.loads((base/'rights/asset-register.json').read_text())
assert len(idx)==935 and set(idx)==set(reg)
h=lambda a:hashlib.sha256(a).hexdigest()
clonepath=root/'overnight/selected-clones.json'
clones={x['id']:x for x in json.loads(clonepath.read_text())} if clonepath.exists() else {}
manifest=[];rows={};groups=collections.defaultdict(list)
for row in items:groups[row['id'].split('_',1)[0]].append(row)
# The brief guidance/transition voices should not artificially hold the game.
# Trim ONLY the quiet middle of measured long silent spans in these specific
# lines. Deliberate dramatic breaths in testimony and narrative are preserved.
trim_ids={'no_mother','nf_rec_no','nu_v_instruction','nb_c02','nc_b_safe','nm_post_prompt','nu_c_husk_mum','nu_c_warm','nu_c_stop','nu_c_tradeoff_pro','nf_hand_hold','na_l09','nu_c_choose','nb_r04','nb_r05','nb_r06','no_dodge','n3m_archive_shutter','na_l_arch_aid','n3m_works_key','nu_v_whistle'}
# Do not flatten all performances into one tempo. Specific measured long quiet
# spans only, retain an intentional breath for intimate lines and 0.36–0.45s
# for straightforward practical turns.
quiet_keep={'no_mother':.76,'nf_rec_no':.65,'nu_c_husk_mum':.64,'nu_c_warm':.62,'nu_c_tradeoff_pro':.62,'n3m_archive_shutter':.52,'na_l_arch_aid':.45,'n3m_works_key':.58,'nu_v_whistle':.78}
retake_path=root/'overnight/retake-eval.json'
retakes={x['id']:x for x in json.loads(retake_path.read_text()) if x['selected']=='retake'} if retake_path.exists() else {}
overrides=set(json.loads((root/'overnight/line-overrides.json').read_text())) if (root/'overnight/line-overrides.json').exists() else set()
for q in (root/'overnight').glob('pass[23456]-*-voices.json'):overrides.update(x['id'] for x in json.loads(q.read_text()))
tempo={'no_dodge':1.14,'nu_c_husk_mum':1.10}  # specific urgent practical cues only; preserve other acting
for i,(prefix,group) in enumerate(sorted(groups.items()),start=31):
 pack=bytearray()
 for row in group:
  name=row['id'];key='v_'+name;assert key not in idx,key;wav=source/(name+'.wav');stamp=source/(name+'.stamp')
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
     if j-a>max(35,int((quiet_keep.get(name,.40)+.22)*50)) and a>4 and j<count-4:
      # preserve a meaningful breath, distinguish quiet pause from word boundaries
      center=(a+j)//2;remove=(j-a-int(quiet_keep.get(name,.40)*50))//2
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
  record={'class':'locally generated original Qwen dialogue','source_pack':i+1,'source_slice_sha256':rawsha,'rate':rate,'channels':channels,'frames':frames,'encoded_sha256':h(clip),'speaker':row['speaker'],'text':row['text'],'direction':row['direction'],'model_revision':'5c390979e4b93af5f2932f90742ca99c7dd04687','source':'overnight/render.py and exact lines.json, same bespoke original synthetic cast','quietSpanEdits':edits,'tempo':speed,'processedPCM_SHA256':h(data.astype('<i2').tobytes())}
  if name in retakes and name not in overrides:record['performanceRetakeDirection']=retakes[name]['extraDirection']
  if name in clones and clones[name]['candidateSHA256']==rawsha:
   clone=clones[name]
   record.update({'model_revision':clone['modelRevision'],'source':'overnight/clone-audition.py; original synthetic character anchor; no real voice imitation','syntheticReference':{'id':clone['anchor'],'sha256':clone['referenceSHA256'],'text':clone['referenceText'],'role':clone['speaker']},'identityMetricOnly':{'originalCosine':clone['currentCosine'],'candidateCosine':clone['candidateCosine']}})
   record.pop('performanceRetakeDirection',None)

  reg[key]=record;pack.extend(clip);rows[name]=[row['speaker'],row['text']]
  manifest.append({'id':name,'sourceSeconds':origframes/rate,'duration':frames/rate,'asr':asr[name]['recognized'],'asrWER':asr[name]['wer'],**record})
 (root/'audio'/f'scene{i+1}.flac').write_bytes(pack);print(prefix,'scene',i+1,len(group),'voices',len(pack),'bytes',flush=True)
regpath.write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n')
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):];s+='\n// Original overnight narrative rewrite voices; indexed per chapter group.\nObject.assign(PB.lines, '+json.dumps(rows,ensure_ascii=False)+');\n';path.write_text(s)
(root/'overnight/voice-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print('new voices',len(rows),'total asset register',len(idx))
