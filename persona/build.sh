#!/bin/sh
# Rebuild public/persona (the Persona Geology companion) and public/persona/wiki.
# The builders live in ~/projects/persona-curvature and read its analysis files,
# so this runs only on the machine that has that tree.  Builds into a scratch
# directory and swaps it in only if every step succeeds.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
OUT="$HERE/../public/persona"
NEW="$OUT.new"
PC=${PERSONA_CURVATURE:-$HOME/projects/persona-curvature}

rm -rf "$NEW"
(cd "$PC/qwen35" && .venv/bin/python companion/build_companion.py --theme mindscapes --out "$NEW")
(cd "$PC/wiki" && .venv/bin/python tools/build_mindscapes.py --out "$NEW/wiki")
python3 "$HERE/finish.py" "$NEW"
python3 "$HERE/check_subset.py" "$NEW"
rm -rf "$OUT"
mv "$NEW" "$OUT"
