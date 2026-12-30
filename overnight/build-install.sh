#!/bin/bash
# Build exactly one app, no upload. Staged from verified frozen working tree.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# The iPhone project: the working copy on the original Mac if there is one, else the copy in this repository.
IOS="${PB_IOS:-$HOME/Code/pitch-black-ios}"; [ -d "$IOS/PitchBlack.xcodeproj" ] || IOS="$ROOT/ios"
DEV="${PB_DEVICE:-}" # needed to install; list yours with: xcrun devicectl list devices
VERSION="${1:?version}" BUILD="${2:?build number}"
MODE="${3:-install}"
[ "$MODE" = build ] || : "${PB_DEVICE:?set PB_DEVICE to your iPhone identifier, or use build instead of install}"
OUT="$ROOT/overnight/native-$VERSION-$BUILD"
mkdir -p "$OUT" "$IOS/games/episode2" "$IOS/build/PitchBlackEpisode2.app"
BUILD_ROOT="${PB_BUILD:-/Volumes/PBBuild}"; [ -d "$BUILD_ROOT" ] || { BUILD_ROOT="$IOS/build/work"; mkdir -p "$BUILD_ROOT"; }
# Preserve source history; exclude test material, authoring, script and source-temp files.
STAGE="$IOS/games/episode2-overnight-stage"
mkdir -p "$STAGE"
for d in audio fonts hrtf vendor pb3d;do mkdir -p "$STAGE/$d";rsync -a --delete --delete-excluded --exclude "*.py" --exclude "*.pyc" --exclude ".*" --exclude "README.md" "$ROOT/$d/" "$STAGE/$d/";done
# Everything index.html loads from the top folder, so a new script can never be left out of the app.
rm -f "$STAGE"/*.js "$STAGE"/*.css "$STAGE"/*.html
for f in index.html $(cd "$ROOT" && python3 -c "import re;print(*sorted({x for x in re.findall(r'(?:src|href)=\"([^\":#]+)\"',open('index.html').read()) if '/' not in x}))");do cp "$ROOT/$f" "$STAGE/$f";done
cp "$ROOT/CREDITS.md" "$STAGE/CREDITS.md"
mkdir -p "$STAGE/rights"
for f in asset-register.json technical-gate.json COMMERCIAL_RELEASE_GATE.md Apache-2.0.txt CC0-1.0.txt game-sound-effects-MIT.txt game-sound-effects-README.md Qwen-model-card.md Qwen-MLX-pinned-model-card.md Qwen-Base-MLX-pinned-model-card.md living-effect-manifest.json epic-voice-manifest.json paced-voice-manifest.json epic-sfx-manifest.json field-recordings.json original-effects.json retakes.json; do
  test ! -f "$ROOT/rights/$f" || cp "$ROOT/rights/$f" "$STAGE/rights/$f"
done
cp "$ROOT/overnight/voice-manifest.json" "$STAGE/rights/overnight-voice-manifest.json"
cp "$ROOT/overnight/sfx-manifest.json" "$STAGE/rights/overnight-foley-manifest.json"
python3 "$ROOT/tests/traced.py"
python3 "$ROOT/rights/check_release.py" >"$OUT/rights.json"
node "$ROOT/tests/market.cjs" >"$OUT/market.txt" || { cat "$OUT/market.txt"; exit 1; }
find "$STAGE" -type f -print0 | sort -z | xargs -0 shasum -a 256 > "$OUT/staged-hashes.txt"
cd "$IOS"
xcodebuild -project PitchBlack.xcodeproj -target PitchBlackEpisode2 -configuration Release -sdk iphoneos -arch arm64 -allowProvisioningUpdates DEVELOPMENT_TEAM="${PB_TEAM:?set PB_TEAM to your Apple team ID}" WEB_SOURCE="$STAGE" SYMROOT="$BUILD_ROOT/dev-PitchBlackEpisode2" OBJROOT="$BUILD_ROOT/obj-dev-PitchBlackEpisode2" CLANG_MODULE_CACHE_PATH="$BUILD_ROOT/mc-PitchBlackEpisode2" MODULE_CACHE_DIR="$BUILD_ROOT/mc-PitchBlackEpisode2" CURRENT_PROJECT_VERSION="$BUILD" MARKETING_VERSION="$VERSION" > "$OUT/build.log" 2>&1
APP="$BUILD_ROOT/dev-PitchBlackEpisode2/Release-iphoneos/PitchBlackEpisode2.app"
codesign --verify --deep --strict "$APP" > "$OUT/signature.log" 2>&1
python3 - "$STAGE" "$APP/web" "$APP/Info.plist" "$VERSION" "$BUILD" <<'PY'
from pathlib import Path
import sys,hashlib,plistlib
a,b,p=map(Path,sys.argv[1:4]);m=plistlib.loads(p.read_bytes())
assert m['CFBundleIdentifier']=='com.purplejam.pitchblack.episode2' and m['CFBundleShortVersionString']==sys.argv[4] and m['CFBundleVersion']==sys.argv[5]
for x in a.rglob('*'):
 if x.is_file() and not x.name.startswith('.'):
  y=b/x.relative_to(a);assert y.is_file() and hashlib.sha256(x.read_bytes()).digest()==hashlib.sha256(y.read_bytes()).digest(),x
print('signed exact source and version verified')
PY
if [ "$MODE" = build ];then echo "Signed candidate ready: $VERSION ($BUILD)";exit 0;fi
# Replace the app in place; no other app, account, or deployment.
xcrun devicectl device install app --device "$DEV" "$APP" --timeout 90 > "$OUT/install.log" 2>&1
xcrun devicectl device info apps --device "$DEV" --filter "bundleIdentifier == 'com.purplejam.pitchblack.episode2'" --json-output "$OUT/device-app.json" > "$OUT/device-list.log" 2>&1
python3 - "$OUT/device-app.json" "$VERSION" "$BUILD" <<'PYVER'
import json,sys
j=json.load(open(sys.argv[1]));a=[x for x in j['result']['apps'] if x['bundleIdentifier']=='com.purplejam.pitchblack.episode2']
assert len(a)==1 and a[0]['version']==sys.argv[2] and a[0]['bundleVersion']==sys.argv[3],a
PYVER
# Exact signed candidate installed and version confirmed; update canonical build even if device is locked.
rsync -a --delete "$STAGE/" "$IOS/games/episode2/"
rsync -a --delete "$APP/" "$IOS/build/PitchBlackEpisode2.app/"
python3 - "$VERSION" "$BUILD" <<'PY'
from pathlib import Path
import re,sys
p=Path('PitchBlack.xcodeproj/project.pbxproj');s=p.read_text()
def update(m):
 t=m[0];t=re.sub(r'CURRENT_PROJECT_VERSION = [^;]+;',f'CURRENT_PROJECT_VERSION = {sys.argv[2]};',t);return re.sub(r'MARKETING_VERSION = [^;]+;',f'MARKETING_VERSION = {sys.argv[1]};',t)
s,n=re.subn(r'B1000000000000000000000[89] = \{isa = XCBuildConfiguration;[^\n]+',update,s);assert n==2;p.write_text(s)
PY
date -u > "$OUT/installed-at.txt"
"$ROOT/overnight/verify-install.sh" "$VERSION" "$BUILD"
echo "Installed and verified $VERSION ($BUILD)"
