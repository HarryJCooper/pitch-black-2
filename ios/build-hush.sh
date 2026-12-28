#!/bin/sh
# Builds Hush as its own iPhone app, beside Pitch Black 2. Installs nothing.
#   PB_TEAM=<your Apple team ID> ios/build-hush.sh <version> <build number>
# Then: xcrun devicectl device install app --device <your iPhone> ios/build/hush/Release-iphoneos/PitchBlackHush.app
set -eu
cd "$(dirname "$0")"
stage="$PWD/games/hush"; mkdir -p "$stage"
rsync -a --delete --exclude pb3d ../stealth/site/ "$stage/"
rsync -a --delete --exclude '*.md' --exclude pb3d-ep2.js ../pb3d "$stage/"
rm -rf build/hush                                        # a second build into the same place leaves a broken signature
xcodebuild -project PitchBlack.xcodeproj -target PitchBlackHush -configuration Release -sdk iphoneos -arch arm64 -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="${PB_TEAM:?set PB_TEAM to your Apple team ID}" WEB_SOURCE="$stage" MARKETING_VERSION="$1" CURRENT_PROJECT_VERSION="$2" \
  SYMROOT="$PWD/build/hush" OBJROOT="$PWD/build/hush-obj" -quiet
codesign --verify --deep --strict build/hush/Release-iphoneos/PitchBlackHush.app
diff -rq "$stage" build/hush/Release-iphoneos/PitchBlackHush.app/web
echo "Hush $1 ($2) is built and signed, and its files match stealth/site"
