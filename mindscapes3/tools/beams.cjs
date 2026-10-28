// Finds where each window's light beams go (version 2): the brightest stretches of the picture
// along its cutout's edge, so light streams out where the original is lit. Writes tools/beams.json,
// which build.py puts into the page. Re-run after changing a window's tilt or anchor.
// Usage: NODE_PATH=<dir with playwright> node tools/beams.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { WORLDS, toImage, halfH } = require('./cutout.cjs');

const root = path.join(__dirname, '..');
const H = 816 / 1456, SAMPLES = 400, MAX_BEAMS = 12;

// the page's rimPoint(), for a unit-wide window: `along` 0..1 round the edge, clockwise from top-left
function rimPoint(along, w, h) {
  let d = along * 2 * (w + h);
  if (d < w) return [-w / 2 + d, h / 2];
  d -= w; if (d < h) return [w / 2, h / 2 - d];
  d -= h; if (d < w) return [w / 2 - d, -h / 2];
  d -= w; return [-w / 2, -h / 2 + d];
}

(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  await tab.setContent('<!doctype html><title>beams</title>');
  const out = {};
  for (const w of WORLDS) {
    const map = toImage(w.rot, w.anchor, w.zoom);
    // sample just inside the edge, where the light would come from
    // top and bottom points follow the window's outline (see cutout.cjs)
    const pts = Array.from({ length: SAMPLES }, (_, i) => { let [x, y] = rimPoint((i + .5) / SAMPLES, .94, H * .9); if (Math.abs(y) > H * .44) y = Math.sign(y) * halfH(w, x / .94 + .5) * H * .9 / .5 * .5; return map(x, y); });
    const src = fs.readFileSync(path.join(root, 'worlds', w.name + '.webp')).toString('base64');
    const lum = await tab.evaluate(async ([src, pts]) => {
      const img = await createImageBitmap(await (await fetch('data:image/webp;base64,' + src)).blob());
      const W = 1600, Hh = Math.round(1600 * 816 / 1456), c = new OffscreenCanvas(W, Hh), g = c.getContext('2d');
      g.drawImage(img, 0, 0, W, Hh);
      const d = g.getImageData(0, 0, W, Hh).data;
      return pts.map(([x, y]) => {                  // average brightness over a small patch
        let s = 0, n = 0;
        for (let j = -12; j <= 12; j += 4) for (let i = -12; i <= 12; i += 4) {
          const px = Math.min(W - 1, Math.max(0, Math.round(x + i))), py = Math.min(Hh - 1, Math.max(0, Math.round(y + j)));
          const k = (py * W + px) * 4; s += (.2126 * d[k] + .7152 * d[k + 1] + .0722 * d[k + 2]) / 255; n++;
        }
        return s / n;
      });
    }, [src, pts]);
    // smooth round the loop, then take the brightest peaks, keeping beams apart
    const sm = lum.map((_, i) => { let s = 0; for (let k = -4; k <= 4; k++) s += lum[(i + k + SAMPLES) % SAMPLES]; return s / 9; });
    const max = Math.max(...sm), floor = Math.max(.22, max * .55), taken = new Uint8Array(SAMPLES), beams = [];
    while (beams.length < MAX_BEAMS) {
      let best = -1;
      for (let i = 0; i < SAMPLES; i++) if (!taken[i] && (best < 0 || sm[i] > sm[best])) best = i;
      if (best < 0 || sm[best] < floor) break;
      beams.push([+((best + .5) / SAMPLES).toFixed(4), +((sm[best] - floor) / Math.max(.01, max - floor) * .5 + .5).toFixed(3)]);
      for (let k = -18; k <= 18; k++) taken[(best + k + SAMPLES) % SAMPLES] = 1;   // keep beams well apart
    }
    out[w.name] = beams.sort((a, b) => a[0] - b[0]);
    console.log(w.name, beams.length, 'beams, brightest', max.toFixed(2));
  }
  fs.writeFileSync(path.join(__dirname, 'beams.json'), JSON.stringify(out));
  await browser.close();
})();
