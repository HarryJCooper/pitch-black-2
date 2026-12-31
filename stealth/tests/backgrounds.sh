#!/bin/sh
# Measures every room's background: backgrounds.sh OUTDIR   (about 8 minutes). Do it with every new engine, then put the figures in BED in site/world.js
set -e; cd "$(dirname "$0")/../.."; mkdir -p "$1"; rm -f "$1"/bg.*
EXTRA="$PWD/stealth/tests/backgrounds.js" node stealth/tests/record.js "$1/bg.wav" "$(seq -s, 0 32)" 4 >"$1/bg.txt" 2>&1
python3 stealth/tests/backgrounds.py "$1"
