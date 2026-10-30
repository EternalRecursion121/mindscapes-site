#!/bin/bash
# Update the Persona Geology post after editing it: put the new .docx in blogpost/, then run
#   persona/geology/post.sh
# It converts the newest .docx into src/data/geology/post.json, rebuilds the site and refreshes
# the preview at https://persona-geology.178-105-127-71.sslip.io/writing/persona-geology/
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 persona/geology/convert_post.py
npm run build 2>&1 | grep -E 'error|Complete!'
rsync -a --delete .vercel/output/static/ /var/www/persona-geology/
git --no-pager diff --stat src/data/geology/post.json
echo "post updated: https://persona-geology.178-105-127-71.sslip.io/writing/persona-geology/"
