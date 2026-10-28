// Renders each world's text layer once and saves it to art/ as a transparent WebP.
// Usage: NODE_PATH=<dir with playwright> node tools/render.cjs [world names...]   (from prototypes/text-windows)
// With names, only those worlds are re-rendered.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { WORLDS: PAGE_WORLDS, cutout } = require('./cutout.cjs');
const fonts = path.join(root, '..', '..', 'fonts');
const WORLDS = [
  '01-the-salt-pilgrimage', '02-library-archipelago', '03-the-lantern-observatory', '04-orchard-ring',
  '05-vitrine', '06-the-drowned-choir', '07-stiltwater',
];
// per-world adjustments to textLayer's options (onImage comes from the page's WORLDS, which also uses it)
const OPTIONS = {
  '07-stiltwater': { accents: .4 },   // let this one's image speak for itself
  '03-the-lantern-observatory': { standalone: true },   // the top window: letters only, no picture under them
  '02-library-archipelago': { letterScale: .86 },       // a smaller window, so smaller letters too
  '06-the-drowned-choir': { accents: .4 },   // fainter over the picture; the spill around it is unchanged
  '03-the-lantern-observatory': { spill: .55 },    // the window above the title: letters fade out sooner
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.setContent('<!doctype html><title>render</title>');
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'text-art.js'), 'utf8') });
  const font = fs.readFileSync(path.join(fonts, 'courier-prime/CourierPrime-Bold-latin.woff2')).toString('base64');
  await page.evaluate(async b64 => {
    const buf = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
    const f = new FontFace('Courier Prime', buf, { weight: '700' });
    await f.load(); document.fonts.add(f);
  }, font);

  fs.mkdirSync(path.join(root, 'art'), { recursive: true });
  const only = process.argv.slice(2);
  for (const [i, name] of WORLDS.entries()) {
    if (only.length && !only.includes(name)) continue;
    const src = fs.readFileSync(path.join(root, 'worlds', name + '.webp')).toString('base64');
    const t0 = Date.now();
    const title = name.replace(/^\d+-/, '').replace(/-/g, ' ');   // '01-the-salt-pilgrimage' -> 'the salt pilgrimage'
    const out = await page.evaluate(async ([src, seed, title, opts]) => {
      const blob = await (await fetch('data:image/webp;base64,' + src)).blob();
      const img = await createImageBitmap(blob);
      const c = await textLayer(img, seed, title, opts);
      const webp = await c.convertToBlob({ type: 'image/webp', quality: .86 });
      const bytes = new Uint8Array(await webp.arrayBuffer());
      let s = ''; for (let j = 0; j < bytes.length; j += 0x8000) s += String.fromCharCode(...bytes.subarray(j, j + 0x8000));
      return btoa(s);
    }, [src, i + 1, title, { ...(OPTIONS[name] || {}), ...(w => w.onImage ? { onImage: w.onImage } : {})(PAGE_WORLDS.find(w => w.name === name)), quad: cutout(PAGE_WORLDS.find(w => w.name === name)) }]);
    const file = path.join(root, 'art', name + '.text.webp');
    fs.writeFileSync(file, Buffer.from(out, 'base64'));
    console.log(name, Math.round(fs.statSync(file).size / 1024) + ' KB', (Date.now() - t0) + ' ms');
  }
  await browser.close();
})();
