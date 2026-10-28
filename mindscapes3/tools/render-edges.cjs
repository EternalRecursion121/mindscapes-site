// Renders each world's edge-letter layer (version 2) once and saves it to art/<name>.edge.webp.
// The cutout shape comes from each world's tilt, read from index.src.html, so re-run this after
// changing a tilt. Usage: NODE_PATH=<dir with playwright> node tools/render-edges.cjs [names...]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const fonts = path.join(root, '..', '..', 'fonts');
const { WORLDS, cutout } = require('./cutout.cjs');

(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  tab.on('pageerror', e => console.error('page error:', e.message));
  await tab.setContent('<!doctype html><title>render</title>');
  await tab.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'edge-art.js'), 'utf8') });
  const font = fs.readFileSync(path.join(fonts, 'courier-prime/CourierPrime-Bold-latin.woff2')).toString('base64');
  await tab.evaluate(async b64 => {
    const f = new FontFace('Courier Prime', Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer, { weight: '700' });
    await f.load(); document.fonts.add(f);
  }, font);
  const only = process.argv.slice(2);
  for (const [i, w] of WORLDS.entries()) {
    if (only.length && !only.includes(w.name)) continue;
    const src = fs.readFileSync(path.join(root, 'worlds', w.name + '.webp')).toString('base64');
    const title = w.name.replace(/^\d+-/, '').replace(/-/g, ' ');
    const t0 = Date.now();
    const out = await tab.evaluate(async ([src, seed, title, quad]) => {
      const img = await createImageBitmap(await (await fetch('data:image/webp;base64,' + src)).blob());
      const c = await edgeLayer(img, seed, title, quad);
      const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: .86 })).arrayBuffer());
      let s = ''; for (let j = 0; j < bytes.length; j += 0x8000) s += String.fromCharCode(...bytes.subarray(j, j + 0x8000));
      return btoa(s);
    }, [src, i + 101, title, cutout(w.rot, w.anchor, w.zoom)]);
    const file = path.join(root, 'art', w.name + '.edge.webp');
    fs.writeFileSync(file, Buffer.from(out, 'base64'));
    console.log(w.name, Math.round(fs.statSync(file).size / 1024) + ' KB', (Date.now() - t0) + ' ms');
  }
  await browser.close();
})();
