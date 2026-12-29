#!/bin/sh
set -eu
ARTVU=$(cd "$(dirname "$0")/.." && pwd)
export ARTVU
cd "${1:-$HOME/GitHub/vision-3-bbs}"
overlay=$(mktemp)
trap 'rm -f "$overlay"' EXIT
printf '{"Replace":{"%s/internal/scripting/artvu_test.go":"%s/tests/artvu_test.go.txt"}}\n' "$PWD" "$ARTVU" > "$overlay"
go test -overlay="$overlay" -count=1 -run '^TestArtVu' ./internal/scripting
