import pathlib,json,re,subprocess,hashlib,wave
root=pathlib.Path(__file__).resolve().parent.parent; source=pathlib.Path('/tmp/pb2-opening-takes')
path=root/'data.js';s=path.read_text()
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1])
regpath=root/'rights/asset-register.json';reg=json.loads(regpath.read_text())
assert len(idx)==832 and set(idx)==set(reg)
items=json.loads((root/'opening-authoring/lines.json').read_text());rows={};manifest=[];pack=bytearray()
for name,speaker,words,direction in items:
 wav=source/(name+'.wav');key='v_'+name;assert key not in idx
 with wave.open(str(wav)) as w:rate=w.getframerate();channels=w.getnchannels();frames=w.getnframes()
 assert rate==24000 and channels==1
 encoded=source/(name+'.flac')
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-map_metadata','-1','-c:a','flac','-compression_level','8',str(encoded)],check=True)
 clip=encoded.read_bytes();assert clip[:4]==b'fLaC' and int.from_bytes(clip[18:26],'big')&((1<<36)-1)==frames
 h=lambda a:hashlib.sha256(a).hexdigest()
 idx[key]=[23,len(pack),len(clip)]
 reg[key]={'class':'locally generated original Qwen dialogue','source_pack':24,'source_slice_sha256':h(wav.read_bytes()),'rate':rate,'channels':channels,'frames':frames,'encoded_sha256':h(clip),'speaker':speaker,'text':words,'direction':direction,'model_revision':'5c390979e4b93af5f2932f90742ca99c7dd04687','source':'opening-authoring/render.py and retake.py (same bespoke synthetic cast)'}
 pack.extend(clip);rows[name]=[speaker,words]
 manifest.append({'id':name,'duration':frames/rate,**reg[key]})
(root/'audio/scene24.flac').write_bytes(pack);regpath.write_text(json.dumps(reg,indent=2)+'\n')
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):];s+='\n// Dramatic opening original voice performances.\nObject.assign(PB.lines, '+json.dumps(rows,ensure_ascii=False)+');\n';path.write_text(s)
(root/'opening-authoring/manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Added',len(rows),'voice performances; new pack',len(pack),'bytes; total',len(idx))
