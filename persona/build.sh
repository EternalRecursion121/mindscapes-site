#!/bin/sh
# Rebuild public/persona (the Persona Geology companion) and public/persona/wiki.
# The builders live in ~/projects/persona-curvature and read its analysis files,
# so this runs only on the machine that has that tree.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
OUT="$HERE/../public/persona"
PC=${PERSONA_CURVATURE:-$HOME/projects/persona-curvature}

rm -rf "$OUT"
(cd "$PC/qwen35" && .venv/bin/python companion/build_companion.py --theme mindscapes --out "$OUT")
(cd "$PC/wiki" && .venv/bin/python tools/build_mindscapes.py --out "$OUT/wiki")
python3 "$HERE/finish.py" "$OUT"
