"""Packs the sounds the stealth version uses, from the main game's packs, its own new sounds and the chosen voices.
  python stealth/tools/build.py        (from the repo folder)"""
import json,re,subprocess,sys,tempfile
from pathlib import Path
R=Path(__file__).resolve().parents[2];S=R/'stealth';site=S/'site'
data=(R/'data.js').read_text();idx=json.loads(re.findall(r'PB.index = (\{.*?\});',data,re.S)[-1])
loops=json.loads(re.findall(r'PB\.loops = (\{.*?\});',data)[0])
for m in re.findall(r'Object\.assign\(PB\.loops,\s*(\{.*?\})\)',data):loops.update(json.loads(m))
src=''.join((site/f).read_text() for f in('game.js','levels.js'));names=set()
for q in re.findall(r"'([A-Za-z_0-9]+)'",src):
    if q in idx and not q.startswith('v_') and q not in('nave','vault'):names.add(q) # those two are only names of rooms here
fam={f'st_{k}':10 for k in'stone grit wet metal wood soft wrapped'.split()}|{'st_soft_turn':2,'slap':8,'bolt_strike':2,'bell':3,'platform_step':4}
for k,n in fam.items():names|={f'{k}{i}' for i in range(n) if f'{k}{i}' in idx}
blob=bytearray();out={}
def add(n,b,loop=None):out[n]=[len(blob),len(b)]+([loop] if loop else []);blob.extend(b)
for n in sorted(names):
    i,o,l=idx[n]
    with open(R/f'audio/scene{i+1}.flac','rb') as f:f.seek(o);add(n,f.read(l),loops.get(n))
with tempfile.TemporaryDirectory() as T:
    for t in('make_sounds','make_people'):subprocess.run([sys.executable,S/f'tools/{t}.py',T],check=True)
    for w in sorted(Path(T).glob('*.wav')):
        f=w.with_suffix('.flac');subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-c:a','flac',f],check=True);add(w.stem,f.read_bytes())
for f in sorted((S/'samples').glob('*.flac')):add(f.stem,f.read_bytes())
lines=json.loads((S/'voice/lines.json').read_text());have=0
for k in lines:
    f=S/f'voice/ready/{k}.flac'
    if f.exists():add('v:'+k,f.read_bytes());have+=1
# Several files rather than one, so a phone can load them side by side and show progress.
part=6*1024*1024;parts=[]
for f in site.glob('sounds-*.flac'):f.unlink()
for j in range(0,len(blob),part):
    n=f'sounds-{j//part}.flac';(site/n).write_bytes(blob[j:j+part]);parts.append(n)
(site/'data.js').write_text("'use strict';\nconst HUSH_DATA="+json.dumps(dict(parts=parts,part=part,size=len(blob),index=out,lines=lines),separators=(',',':'),ensure_ascii=False)+";\nif(typeof module!=='undefined')module.exports=HUSH_DATA;\n")
# How each room rings was traced from its own materials and furniture (pb3d/places-listener.json). They have to match it, and MADE in site/world.js. Without the right ones the game still plays, on the engine's own sums, but that isn't what was tested, so say so and stop
import hashlib
need=dict(reversed(l.split()) for l in (R/'pb3d/echoes-listener.md5').read_text().splitlines() if l.strip());wrong=[f for f,m in need.items() if not (R/'pb3d'/f).exists() or hashlib.md5((R/'pb3d'/f).read_bytes()).hexdigest()!=m]
if wrong and '--without-traced-rooms' not in sys.argv:sys.exit('STOPPED: not the traced rooms this version was tested with: '+', '.join(wrong)+'. Put them in pb3d/, or build with --without-traced-rooms')
import shutil;shutil.rmtree(site/'pb3d',ignore_errors=True);shutil.copytree(R/'pb3d',site/'pb3d',ignore=shutil.ignore_patterns('*.md','places-*.json','echoes-ep2*','echoes-pong*','*-ep2.js','ears.js','src','D2.bin','H5.bin','H7.bin','H1?.bin','H20.bin','turn-D2.bin','turn-H5.bin','turn-H7.bin','turn-H1?.bin','turn-H20.bin')) # two heads: the first one, and a person's
print(len(out),'sounds,',have,'of',len(lines),'voices,',round(len(blob)/1e6,1),'MB in',len(parts),'parts')
