#!/bin/sh
# Records every place at once, a few at a time: all.sh OUTDIR SEED [levels]
cd "$(dirname "$0")/.." && mkdir -p "$1"
echo ${3:-0 1 2 3 4 5 6 7 8 9 10 11} | tr ' ' '\n' | xargs -P ${JOBS:-4} -I{} sh -c "node tests/record.js $1/{}.wav {} $2 > $1/{}.txt 2>&1"
cat "$1"/*.txt
