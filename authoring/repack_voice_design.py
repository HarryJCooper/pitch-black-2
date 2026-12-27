import pathlib,json,subprocess,hashlib,os,shutil
root=pathlib.Path('/tmp/pb2-tts'); orig=pathlib.Path.home()/'Code/pitch-black-episode-2-living-world'; dest=pathlib.Path.home()/'Code/pitch-black-episode-2-combat-voices'
meta=root/'meta.json'
# Read JS using Node for exact current map.
subprocess.run(['node','-e',"const fs=require('fs'),vm=require('vm'),c={PB:{}};vm.createContext(c);vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),c);fs.writeFileSync(process.argv[2],JSON.stringify(c.PB));",str(orig/'data.js'),str(meta)],check=True)
p=json.loads(meta.read_text()); lines=p['lines']; old=p['index']; loops=p['loops']; manifest=json.loads((dest/'combat-lines.json').read_text())
for item in manifest:lines[item['id']]=[item['speaker'],item['text']]
takes=root/'takes'; mp3=root/'mp3'; mp3.mkdir(exist_ok=True)
stage=root/'repack'; (stage/'audio').mkdir(parents=True,exist_ok=True)
groups={}
for key,(ix,start,l) in old.items():groups.setdefault(ix,[]).append((key,start,l))
for item in manifest:groups.setdefault(max(groups)+1 if not any(k.startswith('v_cf') for g in groups.values() for k,_,_ in g) else max(groups),[]).append(('v_'+item['id'],-1,0))
new={}; receipt={'regenerated':[],'retained':[],'missing':[],'effects':[]}
for ix, group in groups.items():
 source=orig/'audio'/f'scene{ix+1}.mp3'; raw=source.read_bytes() if source.exists() else b''; output=bytearray()
 for key,start,l in sorted(group,key=lambda t:t[1]):
  wav=takes/(key[2:]+'.wav') if key.startswith('v_') else None
  if wav and wav.exists():
   f=mp3/(key+'.mp3')
   if not f.exists() or f.stat().st_mtime<wav.stat().st_mtime:
    tmp=mp3/(key+'.tmp.mp3')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(wav),'-ac','1','-ar','24000','-c:a','libmp3lame','-b:a','56k',str(tmp)],check=True); os.replace(tmp,f)
   b=f.read_bytes(); receipt['regenerated'].append(key)
  elif start>=0:
   b=raw[start:start+l]
   if key.startswith('v_'):receipt['retained'].append(key)
   else:receipt['effects'].append({'key':key,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)})
  else:receipt['missing'].append(key); continue
  new[key]=[ix,len(output),len(b)];output.extend(b)
 (stage/'audio'/f'scene{ix+1}.mp3').write_bytes(output)
js="'use strict';\nPB.loops = "+json.dumps(loops,ensure_ascii=False)+";\nPB.lines = "+json.dumps(lines,ensure_ascii=False,indent=2)+";\nPB.index = "+json.dumps(new,ensure_ascii=False)+";\n"
(stage/'data.js').write_text(js)
receipt['effect_count']=len(receipt['effects']); receipt['model']='Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit'; (stage/'voice-repack-receipt.json').write_text(json.dumps(receipt,indent=2))
print('regenerated',len(receipt['regenerated']),'retained',len(receipt['retained']),'missing',receipt['missing'],'effects',receipt['effect_count'])
# All combat lines must be rendered before installation. Atomic file replacements when source complete or explicit partial snapshot.
if not receipt['missing']:
 for f in (stage/'audio').glob('scene*.mp3'):
  tmp=dest/'audio'/(f.name+'.tmp');shutil.copyfile(f,tmp);os.replace(tmp,dest/'audio'/f.name)
 tmp=dest/'data.js.tmp';shutil.copyfile(stage/'data.js',tmp);os.replace(tmp,dest/'data.js')
 shutil.copyfile(stage/'voice-repack-receipt.json',dest/'tests'/'voice-repack-receipt.json');print('INSTALLED')
