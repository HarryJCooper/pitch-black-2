#!/bin/bash
# Replays every chapter, seven at a time, on a frozen copy so edits cannot disturb it. replay.sh <name>
cd "$(dirname "$0")/.."; [ -d node_modules/playwright ] && export PLAYWRIGHT_MODULE="$PWD/node_modules/playwright"; N=${1:?name}; W=${PB_WORK:-/tmp/pitch-black}/replay-$N; mkdir -p "$W/site"
rsync -a --delete --exclude .git --exclude node_modules --exclude ios --exclude output --exclude overnight --exclude handover ./ "$W/site/"
T0="$N-$(date +%s)-$RANDOM"; echo "$T0" > "$W/site/stamp.txt"
P=$((11000 + RANDOM % 9000)); node "$W/site/pass8/serve.cjs" $P & S=$!; sleep 1.5
# the page must come from this very copy, never from a server left over from another run
[ "$(curl -s http://127.0.0.1:$P/stamp.txt)" = "$T0" ] || { echo "WRONG SERVER on $P, nothing tested"; kill $S 2>/dev/null; exit 3; }
order=(0 20 11 21 12 2 3 13 4 14 5 15 6 22 19 7 17 18 8 9 10)
run(){ i=$1; s=${order[$i]}; n=${order[$((i+1))]:-0}; cd "$W/site"; GAME_URL=http://127.0.0.1:$P START=$s STOP_SCENE=$n MAX_MS=900000 OUT="$W/$s.json" ${EXTRA:+env $EXTRA} node tests/night-playthrough.cjs > "$W/$s.log" 2>&1; }
export -f run
for i in "${!order[@]}"; do while [ "$(jobs -rp | wc -l)" -ge 8 ]; do sleep 1; done; run $i & done
for j in $(jobs -rp); do [ $j != $S ] && wait $j; done; kill $S
python3 - "$W" <<'PY'
import json,sys,pathlib
w=pathlib.Path(sys.argv[1]);bad=0
for s in (0,20,11,21,12,2,3,13,4,14,5,15,6,22,19,7,17,18,8,9,10):
    f=w/f'{s}.json'
    if not f.exists(): bad+=1;print(s,'DID NOT FINISH',(w/f'{s}.log').read_text()[-500:].replace('\n',' '));continue
    j=json.loads(f.read_text());r=j['r'];e=[x for x in j['errs'] if 'font' not in x];q=[x for x in j['warns'] if 'missing' in x.lower() or 'unknown' in x.lower()]
    falls=[h.get('falls') for h in r.get('history',[]) if 'falls' in h]
    if e or q: bad+=1
    print(s,'ok' if not(e or q) else 'PROBLEM',round(r.get('elapsed',0)/1000 if r.get('elapsed',0)>5000 else r.get('elapsed',0)),'s falls',falls[-1:] ,e[:3],q[:3])
own={}
for f in sorted(w.glob('*.json')):
    try:j=json.loads(f.read_text())
    except ValueError:continue
    for x in j.get('warns',[]):
        if 'Acoustic world:' in x:bad+=1;print(f.stem,'ROOM ACOUSTICS SWITCHED OFF',x[:200])
        if 'LATE ECHO' in x:bad+=1;print(f.stem,x[:200])
        if 'NO TRACED ECHO: ' in x:own.setdefault(x.split('NO TRACED ECHO: ')[1],[]).append(f.stem)
if own:print(len(own),'rooms make up their own echo:');print(*[f'  {k}  chapter {",".join(v)}' for k,v in own.items()],sep='\n')
print('BAD',bad)
PY
