"""Puts the batches of traced echoes together as pb3d/echoes-ep2-life. Unpack every zip, then name the folders in order; a later one wins.
  python3 -I tests/merge-traced.py BATCH1 BATCH2 BATCH3      (each holds one echoes-ep2-life*.json with its folder beside it)
It ends by holding the result against handover/1.20.1-phone-build.sha256: the very files the iPhone build has."""
import hashlib,json,pathlib,re,shutil,sys
R=pathlib.Path(__file__).resolve().parent.parent;P=R/'pb3d';D=P/'echoes-ep2-life'
if len(sys.argv)<2:sys.exit(__doc__)
if D.exists():shutil.rmtree(D)
D.mkdir();all_=None
for b in map(pathlib.Path,sys.argv[1:]):
    found=sorted(b.rglob('echoes-ep2-life*.json'));assert len(found)==1,(b,found)
    j=json.loads(found[0].read_text());src=found[0].with_suffix('')
    if all_ is None:all_=j|{'rooms':{}}
    for n,v in j['rooms'].items():
        assert re.fullmatch(r'[\w.-]+',v['file']),v['file']
        shutil.copy(src/v['file'],D/v['file']);all_['rooms'][n]=v
used={v['file'] for v in all_['rooms'].values()}
for f in D.iterdir():
    if f.name not in used:f.unlink()
(P/'echoes-ep2-life.json').write_text(json.dumps(all_,separators=(',',':')))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest();files=[P/'echoes-ep2-life.json']+sorted(D.glob('*.bin'))
(P/'echoes-ep2-life.sha256').write_text(''.join(f'{sha(f)}  {f.relative_to(P)}\n' for f in files))
want={l.split()[1]:l.split()[0] for l in (R/'handover/1.20.1-phone-build.sha256').read_text().splitlines() if 'echoes-ep2-life' in l}
wrong=[str(f.relative_to(P)) for f in files if want.get('pb3d/'+str(f.relative_to(P)))!=sha(f)]
print(len(all_['rooms']),'rooms;','the same files as the iPhone build' if not wrong else 'NOT the same as the iPhone build: '+', '.join(wrong[:9]))
sys.exit(bool(wrong))
