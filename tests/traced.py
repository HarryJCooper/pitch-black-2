"""Every room that was drawn again for life's settings has its traced echo here, or nothing gets built.
They are kept out of the public repository. Copy echoes-ep2-life.json and the folder echoes-ep2-life into pb3d/ first."""
import json,pathlib,re,sys
P=pathlib.Path(__file__).resolve().parent.parent/'pb3d'
text=(P/'world-ep2.js').read_text();block=re.search(r"const AGAIN=\{(.*?)\};",text,re.S).group(1);names=[n+' (2)' for n in re.findall(r"(?:'|\")(.+?)(?:'|\"):\{",block)]
index=P/'echoes-ep2-life.json';rooms=json.loads(index.read_text())['rooms'] if index.exists() else {}
gone=[n for n in names if n not in rooms or not (P/'echoes-ep2-life'/rooms[n]['file']).is_file() or (P/'echoes-ep2-life'/rooms[n]['file']).stat().st_size<1000]
if gone or not names:sys.exit('TRACED ECHOES MISSING for %d of %d rooms, nothing built: %s\n%s'%(len(gone),len(names),', '.join(gone),__doc__))
print(len(names),'rooms drawn again, each with its traced echo')
