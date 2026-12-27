#!/bin/bash
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEV="${PB_DEVICE:?set PB_DEVICE to your iPhone identifier}"
VERSION="${1:?}" BUILD="${2:?}"
OUT="$ROOT/overnight/native-$VERSION-$BUILD";END=$(( $(date +%s)+900 ))
while [ "$(date +%s)" -lt "$END" ];do
 if xcrun devicectl device info lockState --device "$DEV" --json-output "$OUT/lock-state.json" --timeout 8 > "$OUT/lock-state.log" 2>&1;then
  if python3 - "$OUT/lock-state.json" <<'PY'
import sys,json
v=json.load(open(sys.argv[1]))['result'];sys.exit(0 if v.get('passcodeRequired') is False else 1)
PY
  then
    "$ROOT/overnight/verify-install.sh" "$VERSION" "$BUILD"
    exit $?
  fi
 fi
 sleep 12
done
echo 'Device remained locked during short verification watch; later scheduled checks can retry.'
