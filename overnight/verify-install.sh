#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEV="${PB_DEVICE:?set PB_DEVICE to your iPhone identifier}"
VERSION="${1:?version}" BUILD="${2:?build number}"
OUT="$ROOT/overnight/native-$VERSION-$BUILD"
test -f "$OUT/installed-at.txt"
xcrun devicectl device info apps --device "$DEV" --json-output "$OUT/device-app-verify.json" --timeout 25 > "$OUT/device-list-verify.log" 2>&1
python3 - "$OUT/device-app-verify.json" "$VERSION" "$BUILD" <<'PYVER'
import json,sys
a=[j for j in json.load(open(sys.argv[1]))['result']['apps'] if j['bundleIdentifier']=='com.purplejam.pitchblack.episode2']
assert len(a)==1 and a[0]['version']==sys.argv[2] and a[0]['bundleVersion']==sys.argv[3],a
PYVER
unlocked() {
 xcrun devicectl device info lockState --device "$DEV" --json-output "$OUT/lock-state.json" --timeout 8 > "$OUT/lock-state.log" 2>&1 || return 1
 python3 - "$OUT/lock-state.json" <<'PY'
import json,sys
sys.exit(0 if json.load(open(sys.argv[1]))['result'].get('passcodeRequired') is False else 1)
PY
}
pending(){ echo "$*" | tee "$OUT/verification-pending.txt";exit 2;}
launch(){
 local name="$1" limit="$2";shift 2
 unlocked || pending "Installed $VERSION ($BUILD); iPhone locked before $name, pending."
 if ! xcrun devicectl device process launch --device "$DEV" --terminate-existing --console --timeout "$limit" com.purplejam.pitchblack.episode2 "$@" > "$OUT/$name.log" 2>&1;then
  if grep -qE 'SELFTEST \{|OFFLINEPERF \{|PERFCHECK \{|TRANSITIONPERF \{' "$OUT/$name.log";then return 0;fi
  if ! unlocked;then pending "Installed $VERSION ($BUILD); $name interrupted or denied with phone locked.";fi
  cat "$OUT/$name.log";echo "$name failed while unlocked" > "$OUT/verification-pending.txt";exit 1
 fi
}
if [ ! -s "$OUT/selftest.json" ];then
 launch selftest 35 --selftest
 python3 - "$OUT" <<'PY'
from pathlib import Path
import json,sys,re
out=Path(sys.argv[1]);s=(out/'selftest.log').read_text();m=re.search(r'SELFTEST (\{.*\})',s);assert m,s
d=json.loads(m[1]);count=json.loads((out/'rights.json').read_text())['assetCount'];assert d['index']==count and d['ok']==count and not d['bad'] and not d['missing'] and d['rightLouder'],d
(out/'selftest.json').write_text(json.dumps(d,indent=2));print('device selftest PASS',count)
PY
fi
if [ "$BUILD" -le 3 ];then pending "Physical sound selftest passed first milestone; next build has shorter performance probes.";fi
if [ ! -s "$OUT/offlineperf.json" ];then
 launch offlineperf 30 --offlineperf
 python3 - "$OUT" <<'PY'
from pathlib import Path
import json,sys,re
p=Path(sys.argv[1]);t=(p/'offlineperf.log').read_text();m=re.search(r'OFFLINEPERF (\{.*\})',t);assert m,t
d=json.loads(m[1]);(p/'offlineperf.json').write_text(json.dumps(d,indent=2));assert not d.get('error') and len(d['profiles'])==3 and all(x['finite'] and x['energy']>0 for x in d['profiles']),d
print('Actual device offline HRTF throughput',[(x['profile'],round(x['realtimeRatio'],2)) for x in d['profiles']])
PY
fi
for profile in native D1 D2;do
 if [ -s "$OUT/perfcheck-$profile.json" ];then continue;fi
 launch "perfcheck-$profile" 28 --perfcheck "--profile=$profile"
 python3 - "$OUT" "$profile" <<'PY'
from pathlib import Path
import json,sys,re
p=Path(sys.argv[1]);name=sys.argv[2];s=(p/('perfcheck-'+name+'.log')).read_text();m=re.search(r'PERFCHECK (\{.*\})',s);assert m,s
d=json.loads(m[1]);assert not d.get('error') and len(d['profiles'])==1 and len(d['directions'])==1 and d['directions'][0]['correct'],d
r=d['profiles'][0];assert r['profile']==name and r['clockRatio']>.95 and r['clockRatio']<1.05 and r['stall']==0 and not r.get('interrupted'),r
(p/('perfcheck-'+name+'.json')).write_text(json.dumps(d,indent=2));print('Device stress',name,'p95',r['frameP95Ms'],'decoded bytes',r['memory']['decodedBytes'])
PY
done
python3 - "$OUT" <<'PY'
import json,sys
from pathlib import Path
p=Path(sys.argv[1]);d=[json.loads((p/('perfcheck-'+n+'.json')).read_text()) for n in ['native','D1','D2']]
(p/'perfcheck.json').write_text(json.dumps({'profiles':[x['profiles'][0] for x in d],'directions':[x['directions'][0] for x in d],'loads':[x['loads'][0] for x in d]},indent=2))
PY
# From third milestone onward, actual scene entry in a nonpersistent WebView.
if [ "$BUILD" -ge 5 ] && [ ! -s "$OUT/transitionperf.json" ];then
 launch transitionperf 32 --transitionperf
 python3 - "$OUT" <<'PYENTRY'
from pathlib import Path
import json,re,sys
p=Path(sys.argv[1]);s=(p/'transitionperf.log').read_text();m=re.search(r'TRANSITIONPERF (\{.*\})',s);assert m,s
d=json.loads(m[1]);assert not d.get('error') and [x['scene'] for x in d['entries']]==[2,19,2],d
assert all(x['sound']['ms']<=5000 and x['voice']['ms']<=5000 and x['loaded']['decodedBytes']<200*1024**2 for x in d['entries']),d
first,last=d['entries'][0],d['entries'][-1];assert last['loaded']['decodedBytes']<=first['loaded']['decodedBytes']+2*1024**2,d
(p/'transitionperf.json').write_text(json.dumps(d,indent=2))
print('Device actual scene entries',[(x['scene'],x['sound']['ms'],x['voice']['ms'],round(x['loaded']['decodedBytes']/1024**2,1)) for x in d['entries']])
PYENTRY
fi
date -u > "$OUT/verified-at.txt";rm -f "$OUT/verification-pending.txt";echo "Verified $VERSION ($BUILD)"
