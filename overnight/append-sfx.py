from pathlib import Path
import re,json,hashlib
root=Path(__file__).resolve().parent.parent;source=Path('/tmp/pb2-night-foley')
rows=json.loads((source/'manifest.json').read_text())
p=root/'data.js';s=p.read_text();m=list(re.finditer(r'PB.index = (\{.*?\});',s,re.S))[-1];idx=json.loads(m[1]);regpath=root/'rights/asset-register.json';reg=json.loads(regpath.read_text())
assert set(idx)==set(reg);packid=max(i[0] for i in idx.values())+1;b=bytearray()
for row in rows:
 name=row['id'];assert name not in idx
 f=(source/(name+'.flac')).read_bytes();assert hashlib.sha256(f).hexdigest()==row['encoded_sha256']
 idx[name]=[packid,len(b),len(f)];b.extend(f)
 reg[name]={'class':row['klass'],'source_pack':packid+1,'license':'Purple Jam original commissioned procedural Foley','source':row['source'],'description':row['description'],'rate':row['rate'],'channels':row['channels'],'frames':row['frames'],'encoded_sha256':row['encoded_sha256'],'processedPCM_SHA256':row['pcm_sha256']}
(root/'audio'/f'scene{packid+1}.flac').write_bytes(b)
p.write_text(s[:m.start(1)]+json.dumps(idx,separators=(',',':'))+s[m.end(1):]+'\n')
regpath.write_text(json.dumps(reg,indent=2,ensure_ascii=False)+'\n')
(root/'overnight/sfx-manifest.json').write_text(json.dumps(rows,indent=2)+'\n')
print('pack',packid+1,'total assets',len(idx))
