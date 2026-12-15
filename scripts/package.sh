#!/bin/sh
# Builds dist/vacs-window-behavior-<version>.kwinscript from package/.
set -eu
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package/metadata.json").KPlugin.Version')
mkdir -p dist
out="$PWD/dist/vacs-window-behavior-$version.kwinscript"
rm -f "$out"
cd package
zip -X -r "$out" metadata.json contents >/dev/null
echo "$out"
