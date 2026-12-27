"""Explicit opt-in pack appender; reads original isolated manifest, writes only
selected project data/index, register and next unused pack. Run AFTER pack.py /
append-sfx.py; rerun after regenerating the main project packs."""
from pathlib import Path
import re,json,hashlib,sys
root=Path(sys.argv[1]).expanduser().resolve();source=Path(__file__).resolve().parent
rows=json.loads((source/'manifest.json').read_text());p=root/'data.js';s=p.read_text()
m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);regpath=root/'rights/asset-register.json';reg=json.loads(regpath.read_text())
assert set(idx)==set(reg)
ids={r['id'] for r in rows};present=ids&set(idx)
if present:
 assert present==ids,'Partial existing material pack'
 for r in rows:
  i,o,l=idx[r['id']];a=(root/'audio'/f'scene{i+1}.flac').read_bytes()[o:o+l]
  assert hashlib.sha256(a).hexdigest()==r['encoded_sha256']==reg[r['id']]['encoded_sha256']
 print('Already indexed exact material clips; no changes');sys.exit(0)
packid=max(i[0] for i in idx.values())+1;b=bytearray()
for r in rows:
 n=r['id'];f=(source/(n+'.flac')).read_bytes();assert hashlib.sha256(f).hexdigest()==r['encoded_sha256']
 assert int.from_bytes(f[18:26],'big')&((1<<36)-1)==r['frames']
 idx[n]=[packid,len(b),len(f)];b.extend(f)
 reg[n]={'class':r['klass'],'source_pack':packid+1,'license':'Purple Jam original commissioned procedural Foley','source':r['source'],'description':r['description'],'rate':r['rate'],'channels':r['channels'],'frames':r['frames'],'encoded_sha256':r['encoded_sha256'],'processedPCM_SHA256':r['pcm_sha256']}
pack=root/'audio'/f'scene{packid+1}.flac'
assert not pack.exists() or pack.read_bytes()==b,'Unexpected unindexed pack file; inspect before overwrite: '+str(pack)
pack.write_bytes(b)
variations=(source/'variations.json').read_text().strip()
s=s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]
s+='\n// Stage 8 original material foot contacts.\nPB.variations = Object.assign(PB.variations || {}, '+variations+');\n'
p.write_text(s);regpath.write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n')
print('Appended material pack',packid+1,'assets',len(rows),'bytes',len(b),'total indexed',len(idx))
