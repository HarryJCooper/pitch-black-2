"""Adds the machine that keeps the vault's papers dry: a real compressor, from the same CC0 set as pass 11.

    python3 pass12/drier.py output/real/src/believable
Safe to run again: it only adds the sound if the game hasn't got it."""
import hashlib,json,re,subprocess,sys
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];SRC=Path(sys.argv[1]).resolve();D=R/'data.js';NAME,FILE,DB='vault_drier','pump',-7
s=D.read_text();m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1])
if NAME in idx:sys.exit(NAME+' is already in')
src=(SRC/f'sounds/{FILE}.flac').read_bytes();c=next(c for c in json.loads((SRC/'credits.json').read_text()) if FILE in c['files']);assert c['licence']=='CC0 1.0'
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i','-','-ac','1','-ar','48000','-f','f32le','-'],input=src,capture_output=True,check=True).stdout,'<f4').astype(float)*10**(DB/20)
raw=np.clip(np.round(x*32767),-32768,32767).astype('<i2').tobytes()
b=bytearray(subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar','48000','-ac','1','-i','-','-map_metadata','-1','-fflags','+bitexact','-c:a','flac','-compression_level','8','-f','flac','-'],input=raw,capture_output=True,check=True).stdout)
b[21]=(b[21]&0xf0)|((len(raw)//2)>>32&0xf);b[22:26]=((len(raw)//2)&0xffffffff).to_bytes(4,'big');b[26:42]=hashlib.md5(raw).digest();b=bytes(b)
i=max(v[0] for v in idx.values())+1;out=R/f'audio/scene{i+1}.flac';assert not out.exists();out.write_bytes(b);idx[NAME]=[i,0,len(b)]
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]
sizes=[(R/f'audio/scene{k+1}.flac').stat().st_size for k in range(i+1)]
s,k=re.subn(r'PB\.packSizes=\[[^\]]*\];',lambda _:'PB.packSizes='+json.dumps(sizes,separators=(',',':'))+';',s);assert k==1
D.write_text(s.rstrip('\n')+f'\n\n// pass 12\nPB.loops["{NAME}"] = {round(len(x)/48000,3)};\n// end pass 12\n')
P=R/'rights/asset-register.json';reg=json.loads(P.read_text())
reg[NAME]={'made_by':'pass12/drier.py','rate':48000,'channels':1,'frames':len(x),'duration':round(len(x)/48000,3),'manifest':'rights/believable-credits.json','class':'CC0 recorded Foley, edited and mixed','replaces_unverified':False,
 'source':[{'id':str(c['freesound_id']),'title':c['title'],'creator':c['by'],'license':'CC0-1.0','url':c['link'],'file':FILE}],'source_sha256':hashlib.sha256(src).hexdigest(),'source_pack':i+1,'encoded_sha256':hashlib.sha256(b).hexdigest()}
P.write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n');print(NAME,'in pack',i+1)
