"""After changing what a room is built of in pb3d/places-listener.json:  python stealth/tools/made.py TRACE_FOLDER
Writes MADE in site/world.js to match: height, ceiling, what the walls soak up, how rough they are. Then the room has to be traced again.
TRACE_FOLDER is the engine's own trace/, for its table of materials"""
import json,re,sys
from pathlib import Path
R=Path(__file__).resolve().parents[2];sys.path.insert(0,sys.argv[1])
from build import MATS
f=R/'stealth/site/world.js';t=f.read_text();old=json.loads(re.search(r'const MADE=(\{.*\});',t)[1]);D=json.loads((R/'pb3d/places-listener.json').read_text())['places'];new={}
for n in old:
    d=D[n];w=d['walls'];q=sum(w.values());new[n]=[d['ceiling']['top'],d['ceiling']['of'],[round(sum(v*MATS[k][1+i] for k,v in w.items())/q,3) for i in range(3)],round(sum(v*MATS[k][0] for k,v in w.items())/q,2)]
    if new[n]!=old[n]:print(n,old[n],new[n])
f.write_text(re.sub(r'const MADE=\{.*\};',lambda m:'const MADE={'+','.join('%s:%s'%(json.dumps(k),json.dumps(v,separators=(',',':'))) for k,v in new.items())+'};',t))
