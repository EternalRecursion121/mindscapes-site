/* Mindscapes theme for the J-spaces live figures. Loaded after p5 and before live.js, which is left untouched.
   The figures draw black ink on white; every colour they set passes through here and has its lightness flipped
   and its hue moved to the nearest of the site's five, so white becomes the page's ground and black its ink. White backgrounds
   are cleared instead of painted, so the page's grain shows through. */
(function () {
  const P = p5.prototype, LO = 0.078, HI = 0.93;          // lightness of the ground (#141414) and of the ink
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h, s, l];
  }
  function rgb(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h % 2 - 1)), m = l - c / 2;
    const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
    return [r + m, g + m, b + m].map(v => Math.round(v * 255));
  }
  // the site's hues: coral, amber, teal, pale blue, lilac (the five used on Persona Geology)
  const PAL = [[239, 132, 99], [242, 190, 106], [92, 201, 177], [143, 176, 238], [185, 154, 242]], INK = [236, 232, 241], GROUND = [20, 20, 20];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function flip(levels) {
    const [r, g, b] = levels, [h, s, l] = hsl(r, g, b), chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (chroma < 10) {                                    // greys: lightness flipped, on a curve that lifts pale tints off the ground
      const out = rgb(0, 0, LO + Math.pow(1 - l, 0.75) * (HI - LO));
      return [out[0], Math.round(out[1] * 0.985), Math.min(255, Math.round(out[2] * 1.02)), levels[3]];   // the ink leans slightly violet
    }
    const pal = PAL[h < 0.75 || h >= 5.5 ? 0 : h < 1.4 ? 1 : h < 3.2 ? 2 : h < 4.5 ? 3 : 4];
    // a pale tint becomes a faint wash of its hue on the ground; a full colour becomes the site's hue; a dark one goes towards the ink
    const out = l >= 0.5 ? mix(GROUND, pal, Math.max(0.22, Math.min(1, (1 - l) / 0.42))) : mix(pal, INK, Math.min(0.6, (0.5 - l) * 1.2));
    return [out[0], out[1], out[2], levels[3]];
  }
  const origColor = P.color;
  for (const name of ['fill', 'stroke']) {
    const orig = P[name];
    P[name] = function (...a) { const c = origColor.apply(this, a); return orig.call(this, ...flip(c.levels)); };
  }
  const bg = P.background;
  P.background = function (...a) {
    const c = origColor.apply(this, a).levels;
    if (c[0] > 250 && c[1] > 250 && c[2] > 250) return this.clear();
    return bg.call(this, ...flip(c));
  };
  // the one label that names a shade: with the lightness flipped, the chips that were darker are now brighter
  const text = P.text;
  P.text = function (s, ...rest) { return text.call(this, typeof s === 'string' ? s.replace(/\bDarker chip\b/, 'Brighter chip').replace(/\bdarker chip\b/, 'brighter chip') : s, ...rest); };
  // the figures' type: IBM Plex Mono (no code ligatures, so <|im_start|> stays as typed) in place of the system monospace
  const FONT = 'IBM Plex Mono', textFont = P.textFont;
  P.textFont = function (f, ...rest) { return textFont.call(this, f === 'monospace' ? FONT : f, ...rest); };
  // hold each sketch until that face has loaded, so its first drawing is measured and drawn in it
  const Real = window.p5, fonts = document.fonts ? Promise.race([
    Promise.all([document.fonts.load('13px "IBM Plex Mono"'), document.fonts.load('bold 13px "IBM Plex Mono"')]),
    new Promise(r => setTimeout(r, 2500))]).catch(() => {}) : Promise.resolve();
  window.p5 = function (sketch, node) { fonts.then(() => new Real(sketch, node)); };
  window.p5.prototype = Real.prototype;
})();
