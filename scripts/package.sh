#!/usr/bin/env bash
# Builds the extension and zips dist/ as wordlens-<version>.zip, the file
# attached to a GitHub release (and the one the Chrome Web Store takes).
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(node -p "require('./manifest.json').version")
pnpm build
out="wordlens-${version}.zip"
rm -f "$out"
(cd dist && zip -qr "../$out" . -x "*.DS_Store")
echo "Wrote $out ($(du -h "$out" | cut -f1))"
