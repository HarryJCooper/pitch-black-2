from pathlib import Path
import json,glob,sys
root=Path(__file__).resolve().parent
files=[root/'no-lines.json',root/'scene-receipts/a/night-lines.json',root/'scene-receipts/b/nb-lines.json',root/'scene-receipts/market/nm-lines.json',root/'scene-receipts/crypt/nu-lines.json',root/'scene-receipts/c/night-c-lines.json',root/'scene-receipts/finale/nf-lines.json']
items={}
for p in files:
 if not p.exists():print('waiting',p);continue
 for v in json.loads(p.read_text()):
  row={'id':v['id'],'speaker':v.get('speaker') or v.get('role'),'text':v['text'],'direction':v.get('direction') or v.get('intent')}
  assert all(row.values()),row
  assert row['id'] not in items or items[row['id']]==row,row['id']
  items[row['id']]=row
overrides=json.loads((root/'line-overrides.json').read_text()) if (root/'line-overrides.json').exists() else {}
for k,v in overrides.items():
 assert k in items,k
 items[k].update(v)
for p in sorted(root.glob('pass[23456]-*-voices.json')):
 for x in json.loads(p.read_text()):
  row={'id':x['id'],'speaker':x.get('speaker') or x.get('role'),'text':x['text'],'direction':x.get('direction') or x.get('intent')}
  assert all(row.values()),row
  items[row['id']]=row
out=root/'lines.json';tmp=out.with_suffix('.tmp');tmp.write_text(json.dumps(list(items.values()),indent=2,ensure_ascii=False)+'\n');tmp.replace(out)
print('COLLECT',len(items),'voices from',len(files),'files')
