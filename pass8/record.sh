#!/bin/bash
# Records every chapter unskipped, eight at a time, with a log of every sound.  record.sh <name> [chapters...]
cd "$(dirname "$0")/.."; [ -d node_modules/playwright ] && export PLAYWRIGHT_MODULE="$PWD/node_modules/playwright"; N=${1:?name}; shift; W=${PB_WORK:-/tmp/pitch-black}/full-$N; mkdir -p "$W/site"
rsync -a --delete --exclude .git --exclude node_modules --exclude ios --exclude output --exclude overnight --exclude handover ./ "$W/site/"
T0="$N-$(date +%s)-$RANDOM"; echo "$T0" > "$W/site/stamp.txt"
P=$((11000 + RANDOM % 9000)); node "$W/site/pass8/serve.cjs" $P & S=$!; sleep 1.5
# the page must come from this very copy, never from a server left over from another run
[ "$(curl -s http://127.0.0.1:$P/stamp.txt)" = "$T0" ] || { echo "WRONG SERVER on $P, nothing tested"; kill $S 2>/dev/null; exit 3; }
order=(0 1 11 12 2 3 13 4 14 5 15 6 16 19 7 17 18 8 9 10); cp "$W/site/tests/epic-record-init.js" "$W/base-init.js"
run(){ s=$1; n=$2; T="$W/t$s"; mkdir -p "$T"; rsync -a "$W/site/tests" "$T/"; { cat "$W/base-init.js"; echo "window.LOGNAME='$s';"; cat "$W/site/pass8/log-init.js"; } > "$T/tests/epic-record-init.js"
 cd "$T"; GAME_URL=http://127.0.0.1:$P SKIP=0 START=$s STOP_SCENE=$n MAX_MS=1500000 RECORD_PCM="$W/$s.pcm" OUT="$W/$s.json" ${EXTRA:+env $EXTRA} node tests/night-listening-driver.cjs > "$W/$s.log" 2>&1; echo "$s $(tail -1 "$W/$s.log" | cut -c1-200)"; }
for i in "${!order[@]}"; do s=${order[$i]}; if [ $# -gt 0 ] && [[ ! " $* " == *" $s "* ]]; then continue; fi
 while [ "$(jobs -rp | wc -l)" -ge 9 ]; do sleep 1; done; run $s ${order[$((i+1))]:-0} & done
for j in $(jobs -rp); do [ $j != $S ] && wait $j; done; kill $S; mv "$W"/site/log-*.jsonl "$W/"
