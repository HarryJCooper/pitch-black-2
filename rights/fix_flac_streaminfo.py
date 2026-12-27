"""Pipe-encoded FLAC has unknown total samples. Set exact frame count for native WebKit decoding."""
import re,json,pathlib,hashlib
root=pathlib.Path(__file__).resolve().parent.parent;s=(root/'data.js').read_text();idx=json.loads(re.findall(r'PB.index = (\{.*?\});',s,re.S)[-1]);rp=root/'rights/asset-register.json';reg=json.loads(rp.read_text());files={};
for n,(i,o,l) in idx.items():
 p=root/'audio'/f'scene{i+1}.flac';a=files.setdefault(i,bytearray(p.read_bytes())) if i not in files else files[i];assert a[o:o+4]==b'fLaC';old=int.from_bytes(a[o+18:o+26],'big');a[o+18:o+26]=((old&~((1<<36)-1))|reg[n]['frames']).to_bytes(8,'big');reg[n]['encoded_sha256']=hashlib.sha256(a[o:o+l]).hexdigest()
for i,b in files.items():(root/'audio'/f'scene{i+1}.flac').write_bytes(b)
rp.write_text(json.dumps(reg,indent=2));print('patched',len(idx),'FLAC headers')
