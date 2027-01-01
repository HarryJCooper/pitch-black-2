#!/bin/sh
# Every test of the guards and the way through, without sound: guards.sh OUTDIR   (about 2 minutes). Each file must end in "failed 0", and careless.txt must show alerts
cd "$(dirname "$0")/../.."; mkdir -p "$1"; export BOT='{"care":0.8,"slip":0.25,"wander":1,"ease":1}'
for p in 0 1 2 3 4 5 6; do node stealth/tests/sim.js $p 3 >"$1/$p.txt" 2>&1 & done
node stealth/tests/whole.js 1 >"$1/whole.txt" 2>&1 & BOT='{"deaf":1,"care":3}' node stealth/tests/sim.js 3 3 >"$1/careless.txt" 2>&1 &
unset BOT; node stealth/tests/corners.js >"$1/corners.txt" 2>&1 & node stealth/tests/still.js >"$1/still.txt" 2>&1 & node stealth/tests/overhead.js >"$1/overhead.txt" 2>&1 & wait; tail -n 1 "$1"/*.txt
