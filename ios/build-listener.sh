#!/bin/sh
# Builds Follow the Listener as its own iPhone app, beside Hush and Pitch Black 2. Installs nothing.
#   PB_TEAM=<your Apple team ID> ios/build-listener.sh <version> <build number>
# Then: xcrun devicectl device install app --device <your iPhone> ios/build/listener/Release-iphoneos/PitchBlackListener.app
set -eu
cd "$(dirname "$0")"
stage="$PWD/games/listener"; mkdir -p "$stage"
rsync -a --delete --exclude pb3d ../stealth/site/ "$stage/"
rsync -a --delete --delete-excluded --exclude '*.md' --exclude '*-ep2.js' --exclude 'echoes-ep2*' --exclude 'echoes-pong*' --exclude 'places-*.json' --exclude src ../pb3d "$stage/"
rm -rf build/listener                                        # a second build into the same place leaves a broken signature
xcodebuild -project PitchBlack.xcodeproj -target PitchBlackListener -configuration Release -sdk iphoneos -arch arm64 -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="${PB_TEAM:?set PB_TEAM to your Apple team ID}" WEB_SOURCE="$stage" MARKETING_VERSION="$1" CURRENT_PROJECT_VERSION="$2" \
  SYMROOT="$PWD/build/listener" OBJROOT="$PWD/build/listener-obj" -quiet
codesign --verify --deep --strict build/listener/Release-iphoneos/PitchBlackListener.app
diff -rq "$stage" build/listener/Release-iphoneos/PitchBlackListener.app/web
echo "Follow the Listener $1 ($2) is built and signed, and its files match stealth/site"
