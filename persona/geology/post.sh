#!/bin/bash
# Update the Persona Geology post from its LessWrong version (the published text), then run
#   persona/geology/post.sh
# It fetches the post from LessWrong into src/data/geology/post.json (printing what changed), rebuilds and refreshes
# the preview at https://persona-geology.178-105-127-71.sslip.io/writing/persona-geology/
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 persona/geology/convert_lw.py --diff
npm run build 2>&1 | grep -E 'error|Complete!'
rsync -a --delete .vercel/output/static/ /var/www/persona-geology/
git --no-pager diff --stat src/data/geology/post.json
echo "post updated: https://persona-geology.178-105-127-71.sslip.io/writing/persona-geology/"
