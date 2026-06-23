#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

NAME="$(node -p "require('./package.json').name")"
VERSION="$(node -p "require('./package.json').version")"
OUT_DIR="$ROOT_DIR/dist"
OUT_FILE="$OUT_DIR/${NAME}-${VERSION}.vsix"

mkdir -p "$OUT_DIR"
rm -f "$OUT_FILE"

exec npx @vscode/vsce package --allow-missing-repository --out "$OUT_FILE" "$@"
