#!/bin/sh
# Copies the playable files of $WEB_SOURCE into the app. Tests, authoring files and server code stay out.
set -eu
dst="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/web"
test -f "$WEB_SOURCE/index.html"
mkdir -p "$dst"
rsync -a --delete --chmod=u+w --exclude tests --exclude authoring --exclude '*-authoring' --exclude '*-manifests' --exclude '*.tgz' --exclude '*.py' --exclude '*.pyc' --exclude README.md --exclude '.*' "$WEB_SOURCE/" "$dst/"
echo "copied $(find "$dst" -type f | wc -l) files from $WEB_SOURCE"
