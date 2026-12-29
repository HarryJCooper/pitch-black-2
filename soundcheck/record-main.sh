#!/bin/bash
# Records every chapter of episode 2 at real speed with a log of every sound, ready for check.py.
#   soundcheck/record-main.sh OUTDIR [chapters...]        from the repo folder. About 12 minutes for all of them.
set -e; R="$(cd "$(dirname "$0")/.." && pwd)"; O="${1:?output folder}"; shift || true; mkdir -p "$O/site"; O="$(cd "$O" && pwd)"
[ -d "$R/node_modules/playwright" ] && export PLAYWRIGHT_MODULE="$R/node_modules/playwright"
rm -rf "$O/site"; mkdir -p "$O/site"; tar -C "$R" --exclude=./.git --exclude=./node_modules --exclude=./ios --exclude=./output --exclude=./overnight --exclude=./handover --exclude=./stealth -cf - . | tar -C "$O/site" -xf -
cd "$O/site"
# MAPS=1 also writes down the floor plan of every place, for pass11/maps.py
if [ -n "$MAPS" ]; then python3 - <<'PY'
t=open('game.js').read();a='function acousticMap(rects, zones = []) {\n';assert t.count(a)==1
open('game.js','w').write(t.replace(a,a+"  try{fetch('/maps',{method:'POST',body:JSON.stringify({scene:S.scene,at:+(PB.ctx?.currentTime||0).toFixed(1),rects,zones:zones.map(z=>({name:z.name,room:z.room,surface:z.surface,test:String(z.test)}))})+'\\n'});}catch{}\n"))
PY
fi
# the player has to know the newest chapters, and the log has to start with the sound
for k in e f g; do [ -f tests/epic-$k-driver.js ] && ! grep -q "'$k'\]" tests/night-listening-driver.cjs && sed -i.bak "s/\(\['a','b','c','d'[^]]*\)\]/\1,'$k']/" tests/night-listening-driver.cjs; done
[ -n "$DRIVER" ] && cp "$DRIVER" tests/night-listening-driver.cjs
cp tests/epic-record-init.js "$O/base-init.js"; echo 48000 > "$O/rate.txt"; T0="$RANDOM-$(date +%s)"; echo "$T0" > stamp.txt; P=$((21000 + RANDOM % 9000))
node pass8/serve.cjs $P & S=$!; trap 'kill $S 2>/dev/null' EXIT; sleep 1.5
[ "$(curl -s --noproxy 127.0.0.1 http://127.0.0.1:$P/stamp.txt)" = "$T0" ] || { echo "WRONG SERVER on $P"; exit 3; }
NAMES="{const k=setInterval(()=>{if(typeof PB!=='undefined'&&PB.scenes?.length&&PB.epicOrder?.length){clearInterval(k);fetch('/names',{method:'POST',body:JSON.stringify({names:PB.scenes.map(s=>s.name),order:[...PB.epicOrder]})+'\n'});}},500);}"
order=($(grep -o 'order=([^)]*)' pass8/replay.sh | head -1 | tr -d 'order=()'))
run(){ s=$1; n=$2; T="$O/t$s"; mkdir -p "$T"; cp -R "$O/site/tests" "$T/"; mkdir -p "$T/pass8"; cp "$O/site/pass8/log-init.js" "$T/pass8/"
 { echo "{const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000})}};}"; cat "$O/base-init.js"; echo "$NAMES"; grep -q log-init "$O/site/tests/night-listening-driver.cjs" || { echo "window.LOGNAME='$s';"; cat "$O/site/pass8/log-init.js"; }; } > "$T/tests/epic-record-init.js"; cd "$T"
 LOGNAME=$s GAME_URL=http://127.0.0.1:$P SKIP=0 START=$s STOP_SCENE=$n MAX_MS=${MAX:-560000} RECORD_PCM="$O/$s.pcm" OUT="$O/$s.json" ${EXTRA:+env $EXTRA} node tests/night-listening-driver.cjs > "$O/$s.log" 2>&1 || true; echo "$s $(tail -1 "$O/$s.log" | cut -c1-160)"; rm -rf "$T"; }
for i in "${!order[@]}"; do s=${order[$i]}; if [ $# -gt 0 ] && [[ ! " $* " == *" $s "* ]]; then continue; fi
 while [ "$(jobs -rp | wc -l)" -gt ${JOBS:-7} ]; do sleep 1; done; run $s ${order[$((i+1))]:-0} & done
for j in $(jobs -rp); do [ $j != $S ] && wait $j; done; mv "$O"/site/log-*.jsonl "$O/"; echo "${order[*]}" > "$O/order.txt"
rm -rf "$O/site"
