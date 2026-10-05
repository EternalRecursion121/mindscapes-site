#!/bin/sh
# Renders every ad variant to out/ with headless Chrome.
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
render() { # name variant size world
  h=1350; [ "$3" = story ] && h=1920
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --force-device-scale-factor=1 --window-size=1080,$h --virtual-time-budget=8000 \
    --screenshot="out/$1-$3.png" "file://$PWD/ad.html?v=$2&s=$3&w=$4" 2>/dev/null
}
for s in feed story; do
  render brand brand $s choir
  render pitch pitch $s lantern
  render roles roles $s salt
done
ls -1 out
