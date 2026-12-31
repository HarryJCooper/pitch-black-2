#!/bin/bash
# Plays all of Follow the Listener, drawn faster than real time, and measures it (6 to 8 minutes).
#   bash soundcheck/whole/listener.sh GAME_FOLDER OUT
# Give it a COPY of the game: the engine's player of 24 sounds is left out when drawing, so this switches it on in the copy.
H="$(cd "$(dirname "$0")/.." && pwd)"; R=$1; O=$2; rm -rf "$O"; cd "$R"
sed -i 's/seats=!ctx.startRendering/seats=true/' pb3d/world.js
JOBS=4 sh stealth/tests/all.sh "$O" 1 "0 1 2 3 4 5 6" > "$O.log" 2>&1
cd "$H"; python3 check.py "$O=Follow the Listener" --out "$O-report" > "$O-report.txt" 2>&1; python3 said.py "$O" --jobs 3 > "$O-said.txt" 2>&1
node cues-hush.cjs "$R" "$O-cues.jsonl"; python3 guards.py "$O-cues.jsonl" > "$O-guards.txt" 2>&1
grep "recognised with\|buried" "$O-report.txt" | cut -c1-200; grep -v "^ok" "$O-guards.txt"; head -1 "$O-said.txt"
