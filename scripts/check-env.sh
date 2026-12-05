#!/usr/bin/env sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

node scripts/check-env.mjs

if [ -x "$ROOT_DIR/.venv/bin/python" ]; then
  VENV_PY="$ROOT_DIR/.venv/bin/python"
elif [ -x "$ROOT_DIR/.venv/Scripts/python.exe" ]; then
  VENV_PY="$ROOT_DIR/.venv/Scripts/python.exe"
else
  echo "Missing Python virtual environment under $ROOT_DIR/.venv" >&2
  exit 1
fi

"$VENV_PY" -m pytest oracle
