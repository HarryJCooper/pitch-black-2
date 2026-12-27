#!/bin/bash
set -e
cd "$(dirname "$0")/.."
pid=$(cat overnight/render.pid)
while kill -0 "$pid" 2>/dev/null;do sleep 6;done
python3 overnight/collect.py
SEED_OFFSET=4000 /tmp/pb2-tts/venv/bin/python overnight/render.py > overnight/render-remainder.log 2>&1
