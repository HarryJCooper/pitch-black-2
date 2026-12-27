import json,pathlib,sys
root=pathlib.Path(__file__).resolve().parent
files=[pathlib.Path('/tmp/pb2-director-a/director-lines.json'),pathlib.Path('/tmp/pb2-director-b/db-lines.json'),pathlib.Path('/tmp/pb2-director-c/director-c-lines.json'),pathlib.Path('/tmp/pb2-director-market/dm-lines.json'),pathlib.Path('/tmp/pb2-director-crypt/du-lines.json'),pathlib.Path('/tmp/pb2-director-finale/df-lines.json'),root/'dr-lines.json']
items=[]
for p in files:
 if not p.exists():print('Pending:',p.name);continue
 for v in json.loads(p.read_text()):
  row={'id':v['id'],'speaker':v.get('speaker') or v.get('role'),'text':v['text'],'direction':v['direction'],'source':p.name}
  assert row['id'].startswith(('da_','db_','dc_','dm_','du_','df_','dr_'));assert row['speaker'] and row['text'];items.append(row)
edits=json.loads((root/'director-edits.json').read_text())
for row in items:
 if row['id'] in edits:row.update(edits[row['id']])
assert len({x['id'] for x in items})==len(items)
(root/'lines.json').write_text(json.dumps(items,indent=2,ensure_ascii=False)+'\n')
print(len(items),'unique voice lines')
