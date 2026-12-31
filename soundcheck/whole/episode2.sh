#!/bin/bash
# Plays all of episode 2 at real speed on one setting (about 18 minutes) and measures it (about 6).
#   bash soundcheck/whole/episode2.sh GAME_FOLDER OUT standard|own [chapters...]
# Needs about .7 GB free. Run nothing else beside it. Give full paths. PLAYWRIGHT_MODULE says where Playwright is.
H="$(cd "$(dirname "$0")/.." && pwd)"; R=$1; O=$2; S=$3; shift 3; ALL="${*:-0 22 20 11 21 12 2 3 13 4 14 5 15 6 19 7 17 18 8 9 10}"
[ "$S" = own ] && export PROFILE=pb3d
rm -rf "$O" "$O-title"; mkdir -p "$O"; cd "$R"; export REPO="$R" AUDIT="$O/audit" MAPS=1
T=""; L=""; for c in $ALL; do case $c in 0|22) T="$T $c";; *) L="$L $c";; esac; done
[ -n "$T" ] && JOBS=1 bash "$H/record-main.sh" "$O-title" $T > "$O-title.log" 2>&1 &
[ -n "$L" ] && JOBS=4 DRIVER="$H/whole/ep2-player.cjs" EXTRA="ROUTE=seller HELP=1 ARCHIVE=1 EPIC_EXPLORE=1 EPIC_LATE_EXPLORE=1 CHOICE=${CHOICE:-R} CURIOUS=5" bash "$H/record-main.sh" "$O" $L > "$O.log" 2>&1
wait
for c in $T; do for f in "$O-title/$c".* "$O-title/log-$c.jsonl"; do [ -e "$f" ] && ln -sfn "$f" "$O/$(basename "$f")"; done; done
cd "$H"; export OPENBLAS_NUM_THREADS=1
( python3 check.py "$O" --out "$O-report" > "$O-report.txt" 2>&1; python3 cues-ep2.py "$O" > "$O-cues.jsonl"; python3 guards.py "$O-cues.jsonl" --near 32 > "$O-guards.txt" 2>&1 ) &
python3 whole/fl.py "$O"/*.pcm > "$O-repeats.txt" 2>&1 & python3 low.py "$O" > "$O-bass.txt" 2>&1 & wait
python3 said.py "$O" --jobs 2 > "$O-said.txt" 2>&1; python3 whole/missed.py "$R" "$O-said.txt" > "$O-missed.txt"
echo "Faults (must be empty):"; grep -ho "TypeError.\{0,120\}\|Acoustic world.\{0,120\}" "$O".log "$O"/*.log | sort | uniq -c
echo "Crackle (jumps there: hundreds is a fault):"; python3 blocks.py "$O"/*.pcm
echo "Audio players shut off (must be empty):"; grep -H "^.shut off" "$O"/*.log | cut -c1-160
echo "Acoustics turned down (must be empty; 1 lighter, 0 off):"; grep -H "^.clock..*acoustics [01]" "$O"/*.log | cut -c1-160; echo "slips of the audio clock: $(cat "$O"/*.log | grep -c "^.clock. .*slipped 0.[0-9]*[1-9]")"
grep "recognised with\|buried" "$O-report.txt" | cut -c1-200; echo "guard rows not ok:"; grep -v "^ok" "$O-guards.txt"; head -1 "$O-said.txt"; echo "Then read $O-report.txt, delete $O/*.pcm"
