"""Every room that was drawn again for life's settings has its traced echo here, or nothing gets built.
They are kept out of the public repository. Copy echoes-ep2-life.json, echoes-ep2-life.sha256 and the folder echoes-ep2-life into pb3d/ first."""
import hashlib,json,pathlib,re,sys
P=pathlib.Path(__file__).resolve().parent.parent/'pb3d'
text=(P/'world-ep2.js').read_text();block=re.search(r"const AGAIN=\{(.*?)\};",text,re.S).group(1);names=[n+' (2)' for n in re.findall(r"(?:'|\")(.+?)(?:'|\"):\{",block)]
index=P/'echoes-ep2-life.json';rooms=json.loads(index.read_text())['rooms'] if index.exists() else {}
gone=[n for n in names if n not in rooms or not (P/'echoes-ep2-life'/rooms[n]['file']).is_file() or (P/'echoes-ep2-life'/rooms[n]['file']).stat().st_size<1000]
if gone or not names:sys.exit('TRACED ECHOES MISSING for %d of %d rooms, nothing built: %s\n%s'%(len(gone),len(names),', '.join(gone),__doc__))
sums=P/'echoes-ep2-life.sha256';want=dict(reversed(l.split()) for l in sums.read_text().splitlines() if 'echoes-ep2-life' in l) if sums.exists() else {}
need=['echoes-ep2-life.json']+['echoes-ep2-life/'+rooms[n]['file'] for n in names]
wrong=[f for f in need if want.get(f)!=hashlib.sha256((P/f).read_bytes()).hexdigest()]
if wrong:sys.exit('TRACED ECHOES DIFFER from their checksums, nothing built: '+', '.join(wrong))
print(len(names),'rooms drawn again, each with its traced echo')
