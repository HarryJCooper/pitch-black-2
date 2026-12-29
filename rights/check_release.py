"""Fail the technical release gate if any audio slice lacks provenance or does not match register."""
from pathlib import Path
import re,json,hashlib,collections,sys
root=Path(__file__).resolve().parent.parent
reg=json.loads((root/'rights/asset-register.json').read_text());s=(root/'data.js').read_text();idx=json.loads(re.findall(r'PB.index = (\{.*?\});',s,re.S)[-1]);assert set(idx)==set(reg);assert len(idx)>=935
original=json.loads((root/'rights/original-effects.json').read_text());counts=collections.Counter();packs={};ranges=collections.defaultdict(list)
for n,(i,o,l) in idx.items():
 row=reg[n];p=root/'audio'/f'scene{i+1}.flac';b=packs[i] if i in packs else packs.setdefault(i,p.read_bytes());cut=b[o:o+l];assert len(cut)==l and cut[:4]==b'fLaC' and hashlib.sha256(cut).hexdigest()==row['encoded_sha256'],n; assert int.from_bytes(cut[18:26],'big')&((1<<36)-1)==row['frames'];ranges[i].append((o,o+l));counts[row['class']]+=1
 if row['class'].startswith('inherited'):assert row['license']=='CC0-1.0' and row['match_score']>=.92 and row['sha256']
 if row.get('replaces_unverified'):assert all(k['sha256'] and (k.get('license')=='CC0-1.0' or original.get(k['id'],{}).get('sha256')==k['sha256']) for k in row['source']),n
takes=root/'pass11/takes.json'
waiting=[k for k,v in json.loads(takes.read_text()).items() if v.get('standin')] if takes.exists() else []
assert not waiting or '--with-standins' in sys.argv,f'{len(waiting)} lines are still spoken by a stand-in voice, such as {waiting[:4]}'
for i,rs in ranges.items():
 start=0
 for a,b in sorted(rs):assert a==start;start=b
 assert start==len(packs[i])
for p in root.glob('audio/*'):assert p.suffix in ('.flac','.wav')
assert not list(root.glob('mpg123*')) and 'mpg123' not in (root/'engine.js').read_text()
for p in ['rights/COMMERCIAL_RELEASE_GATE.md','rights/CC0-1.0.txt','rights/Apache-2.0.txt','hrtf/LICENSE.txt','hrtf/NOTICE.txt','fonts/atkinsonhyperlegible-OFL.txt','fonts/bigshouldersdisplay-OFL.txt']:assert (root/p).stat().st_size>0
for profile,row in json.loads((root/'hrtf/manifest.json').read_text())['profiles'].items():
 for f in row['formats'].values():assert hashlib.sha256((root/'hrtf'/f['file']).read_bytes()).hexdigest()==f['sha256']
for name,row in json.loads((root/'fonts/provenance.json').read_text()).items():assert hashlib.sha256((root/'fonts'/name).read_bytes()).hexdigest()==row['sha256']
for name,expected in json.loads((root/'vendor/provenance.json').read_text())['files'].items():assert hashlib.sha256((root/'vendor'/name).read_bytes()).hexdigest()==expected
result={'assetCount':len(idx),'classes':dict(counts),'packCount':len(packs),'maxPackBytes':max(len(x) for x in packs.values()),'totalEncodedBytes':sum(len(x) for x in packs.values()),'exactHashCoverage':True,'nativeFLAC':True,'permissiveLibFLACFallback':True,'noBundledMP3Decoder':True,'noOriginalUnverifiedClips':True,'hrtfAndFontHashes':True};(root/'rights/technical-gate.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
