// Text art for the Mindscapes windows: accents of "mindscapes" letters for each world.
// Rendered once, ahead of time, by render.cjs, as a transparent layer that the page adds
// over the image as light. The layer is larger than the image so letters can run off it.
//
// After the Camellia Sinensis poster: letters run in evenly spaced lines along the image's
// contours (Jobard & Lefer's evenly spaced streamlines over its structure tensor). Inside the
// image they are only accents, on the brightest, most shaped and most colourful parts. Around
// the border the image unravels into them: they build up just inside the edge and carry on
// outward through mirror reflections of the image, thinning, shrinking and breaking up with
// distance. Letters run on continuously, so words break wherever a line does.
const FONT = '"Courier Prime", "Courier New", monospace';
const LETTERS = 'mindscapes';   // each line spells this or the world's own name, at random

function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let acc = 0, n = 0;
    for (let x = -r; x < w; x++) {
      if (x + r < w) { acc += src[y * w + x + r]; n++; }
      if (x - r - 1 >= 0) { acc -= src[y * w + x - r - 1]; n--; }
      if (x >= 0) tmp[y * w + x] = acc / n;
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0, n = 0;
    for (let y = -r; y < h; y++) {
      if (y + r < h) { acc += tmp[(y + r) * w + x]; n++; }
      if (y - r - 1 >= 0) { acc -= tmp[(y - r - 1) * w + x]; n--; }
      if (y >= 0) out[y * w + x] = acc / n;
    }
  }
  return out;
}

function field(img, CW, CH, cell) {
  const w = Math.round(CW / cell), h = Math.round(CH / cell);
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) lum[i] = (.2126 * d[i * 4] + .7152 * d[i * 4 + 1] + .0722 * d[i * 4 + 2]) / 255;
  const L = boxBlur(lum, w, h, 1);
  const jxx = new Float32Array(w * h), jxy = new Float32Array(w * h), jyy = new Float32Array(w * h);
  const at = (x, y) => L[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 8;
    const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 8;
    const i = y * w + x;
    jxx[i] = gx * gx; jxy[i] = gx * gy; jyy[i] = gy * gy;
  }
  const R = 3;
  const Jxx = boxBlur(jxx, w, h, R), Jxy = boxBlur(jxy, w, h, R), Jyy = boxBlur(jyy, w, h, R);
  const energy = new Float32Array(w * h), angle = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    energy[i] = Jxx[i] + Jyy[i];
    // direction along the contour: perpendicular to the dominant gradient
    angle[i] = .5 * Math.atan2(2 * Jxy[i], Jxx[i] - Jyy[i]) + Math.PI / 2;
  }
  const idx = (x, y) => Math.min(h - 1, Math.max(0, (y / cell) | 0)) * w + Math.min(w - 1, Math.max(0, (x / cell) | 0));
  const pct = (arr, p, mask) => {
    const v = []; for (let i = 0; i < arr.length; i++) if (!mask || mask(i)) v.push(arr[i]);
    v.sort((a, b) => a - b); return v.length ? v[Math.floor(p * (v.length - 1))] : 0;
  };
  return { lum, d, energy, angle, idx, pct, w, h };
}

// spatial hash of placed letters, so lines keep their distance from each other
function occupancy(cell) {
  const m = new Map();
  const key = (cx, cy) => cx * 73856093 ^ cy * 19349663;
  return {
    add(x, y) { const k = key(Math.floor(x / cell), Math.floor(y / cell)); (m.get(k) || m.set(k, []).get(k)).push(x, y); },
    near(x, y, r) {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), n = Math.ceil(r / cell), r2 = r * r;
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const a = m.get(key(cx + i, cy + j)); if (!a) continue;
        for (let q = 0; q < a.length; q += 2) { const dx = a[q] - x, dy = a[q + 1] - y; if (dx * dx + dy * dy < r2) return true; }
      }
      return false;
    },
  };
}


// onImage: how bright the unravelling letters are where they still sit on the image (they are
// full strength once off it); accents: strength of the accent letters inside the image
// spill: how far letters reach past the image, as a share of the usual distance
// quad: the window's cutout (version 2: corners in pixels of a 1600-wide image, origin at its centre,
// y down). The letters then frame that outline instead of the image's rectangle.
// standalone: the letters stand in for the whole picture (no picture is drawn under them), so they
// are not dimmed over it and fill its dark parts too
async function textLayer(img, seed, worldName, { onImage = .4, accents = 1, spill: reachK = 1, quad = null, standalone = false, letterScale = 1 } = {}) {
  const NAME = worldName.toLowerCase();
  const pickWord = () => Math.random() < .5 ? LETTERS : NAME;
  const IW = 1600, IH = Math.round(IW * 816 / 1456);
  const M = Math.round(IW * .42);            // margin around the image the letters can run into
  const CW = IW + 2 * M, CH = IH + 2 * M;
  const k = IW / 1600 * 2.6 * letterScale;   // letter size, scaled for the viewfinder (1.1 of a phone's width)
  const c = new OffscreenCanvas(CW, CH);
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  // seeded, so re-rendering a world gives the same spill
  let st = seed * 2654435761 >>> 0;
  const rand = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const noise = (nx, ny) => {
    const g = Float32Array.from({ length: (nx + 1) * (ny + 1) }, rand);
    return (u, v) => {
      const fx = u * nx, fy = v * ny, ix = Math.min(nx - 1, Math.max(0, fx | 0)), iy = Math.min(ny - 1, Math.max(0, fy | 0));
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const at = (i, j) => g[(iy + j) * (nx + 1) + ix + i];
      return (at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty;
    };
  };
  const n1 = noise(7, 5), n2 = noise(30, 20);
  // The outline the letters frame: the image's rectangle, or the cutout. edgeAt() gives the signed
  // distance to it (negative inside), the nearest side, how far along that side, and its outward normal.
  const P = (quad || [[-IW / 2, -IH / 2], [IW / 2, -IH / 2], [IW / 2, IH / 2], [-IW / 2, IH / 2]])
    .map(([x, y]) => [x * IW / 1600 + M + IW / 2, y * IW / 1600 + M + IH / 2]);
  const sides = P.map(([ax, ay], k) => {
    const [bx, by] = P[(k + 1) % P.length], len = Math.hypot(bx - ax, by - ay);
    let nx = (by - ay) / len, ny = -(bx - ax) / len;
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cy = P.reduce((a, p) => a + p[1], 0) / P.length;
    if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
    return { ax, ay, ex: bx - ax, ey: by - ay, len, nx, ny };
  });
  const edgeAt = (x, y) => {
    let best = Infinity, side = 0, along = 0, inside = true;
    sides.forEach((s, k) => {
      const u = Math.max(0, Math.min(1, ((x - s.ax) * s.ex + (y - s.ay) * s.ey) / (s.len * s.len)));
      const d = Math.hypot(x - s.ax - u * s.ex, y - s.ay - u * s.ey);
      if (d < best) { best = d; side = k; along = u; }
      if ((x - s.ax) * s.nx + (y - s.ay) * s.ny > 0) inside = false;
    });
    return { d: inside ? -best : best, side, along };
  };
  // 1 on the image; past its edge, fades to 0 over a ragged distance into the margin
  // ... and in any case to nothing by RIM short of the canvas edge, so the sheet never ends in a line
  const RIM = M * .18;
  const toEdge = (x, y) => Math.min(x, CW - x, y, CH - y);
  const rimFade = (x, y) => Math.min(1, Math.max(0, (toEdge(x, y) - RIM * .2) / RIM));
  const spill = (x, y) => {
    const d = Math.max(0, edgeAt(x, y).d);
    const reach = reachK * M * (.72 + .48 * (n1(x / CW, y / CH) * .75 + n2(x / CW, y / CH) * .25));
    return (d === 0 ? 1 : Math.max(0, 1 - d / reach)) * rimFade(x, y);
  };

  // the image surrounded by mirror copies of itself: past the edge, the letters read the
  // image folding back on itself, so its patterns recur outward
  const ext = new OffscreenCanvas(CW, CH), ex = ext.getContext('2d');
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    ex.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1, i < 0 ? M : i > 0 ? M + 2 * IW : M, j < 0 ? M : j > 0 ? M + 2 * IH : M);
    ex.drawImage(img, 0, 0, IW, IH);
  }
  const F = field(ext, CW, CH, 4);
  const at = (x, y) => F.idx(x, y);
  // signed distance to the image's edge: negative inside, positive outside
  const sd = (x, y) => edgeAt(x, y).d;
  // 0 deep in the picture, rising to 1 at its edge (over the inner EDGE_BAND), 1 outside it
  const EDGE_BAND = IH * .16;
  const edgeBand = (x, y) => { const d = sd(x, y); return d >= 0 ? 1 : Math.pow(Math.max(0, 1 + d / EDGE_BAND), 1.6); };
  const chroma = new Float32Array(F.lum.length);
  for (let i = 0; i < chroma.length; i++) {
    const r = F.d[i * 4], g = F.d[i * 4 + 1], b = F.d[i * 4 + 2];
    chroma[i] = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
  }

  // ---- version 3: everything on one grid ----
  // Upright letters on a fixed typewriter grid instead of bent along the picture's contours, a little
  // smaller than before. Each cell holds one letter or is left blank: blank where the picture is dark,
  // where the letters thin out, and in drifting patches (from noise), so the grid reads as a texture
  // with gaps. The same three jobs as before: accents on the picture's bright, shaped and colourful
  // parts; the picture unravelling into letters near its edge; and the spill out into the dark.
  {
    const FS = 8 * k, CELLW = FS * .62, CELLH = FS * 1.02;
    const BIN = IH * .16;
    const n3 = noise(14, 10), n4 = noise(56, 40), holes = noise(40, 30), holes2 = noise(120, 90);
    const reach = (x, y) => reachK * M * (.6 + .6 * (n3(x / CW, y / CH) * .7 + n4(x / CW, y / CH) * .3));
    const amount = (x, y) => {                    // 0..1: how strongly the picture unravels here
      const d = sd(x, y);
      if (d <= -BIN) return 0;
      if (d < 0) return Math.pow(1 + d / BIN, 1.6);
      return Math.max(0, 1 - d / reach(x, y)) * rimFade(x, y);
    };
    const thr = F.pct(F.lum, .22), top = F.pct(F.lum, .98);
    const bar = (x, y) => standalone ? thr * .35 : (sd(x, y) < 0 ? thr * (1 - amount(x, y)) : thr);
    const accentLum = F.pct(F.lum, .62), accentChroma = F.pct(chroma, .72);
    const eThr = F.pct(F.energy, .5);
    // Over the picture the letters are dimmed to DIM in the middle, rising to full at the edge band
    // (this used to be the page's job; it moved here so the highlights below can stay bright).
    const DIM = standalone ? 1 : .4;
    // Highlights: a few of the picture's most striking spots (bright, detailed or colourful: lit
    // windows, a sun, figures against the sky) picked out with a patch of brighter, denser letters.
    const HL = [];
    {
      const eTop = Math.max(1e-6, F.pct(F.energy, .98));
      const score = i => F.lum[i] * (.5 + F.energy[i] / eTop) + chroma[i] * .6;
      const cand = [];
      for (let gy = 0; gy < F.h; gy += 2) for (let gx = 0; gx < F.w; gx += 2) {
        const i = gy * F.w + gx, x = (gx + .5) * (CW / F.w), y = (gy + .5) * (CH / F.h);
        if (sd(x, y) < -EDGE_BAND * 1.2) cand.push([score(i), x, y]);
      }
      cand.sort((a, b) => b[0] - a[0]);
      const minGap = IW * .12;
      for (const [sc, x, y] of cand) {
        if (HL.length >= 6) break;
        if (HL.every(([hx, hy]) => Math.hypot(hx - x, hy - y) > minGap)) HL.push([x, y, IW * (.035 + Math.random() * .03)]);
      }
    }
    const highlight = (x, y) => {
      let h = 0;
      for (const [hx, hy, r] of HL) { const q = Math.hypot(x - hx, y - hy) / r; if (q < 1) h = Math.max(h, Math.pow(1 - q * q, 1.5)); }
      return h;
    };
    ctx.font = `700 ${FS.toFixed(1)}px ${FONT}`;
    for (let row = 0, y = CELLH / 2; y < CH; row++, y += CELLH) {
      const word = row % 2 ? LETTERS : NAME;      // rows alternate between the two words
      let li = (row * 7) % word.length;
      for (let x = CELLW / 2; x < CW; x += CELLW, li = (li + 1) % word.length) {
        const ch = word[li];
        if (ch === ' ') continue;
        const i = at(x, y), l = F.lum[i], e = edgeBand(x, y), d = sd(x, y);
        const r = F.d[i * 4], g = F.d[i * 4 + 1], b = F.d[i * 4 + 2];
        const hl = highlight(x, y);
        // blank patches, so the grid has gaps (fewer inside a highlight)
        const hole = holes(x / CW, y / CH) * .65 + holes2(x / CW, y / CH) * .35;
        if (hole < (d < 0 ? .5 - .1 * e : .4) - .35 * hl) continue;
        let alpha = 0, col = null;
        // highlights: the picture's own colour, lifted, at full strength
        if (hl > .05 && l > thr * .5) {
          const ah = .95 * hl;
          const c3 = v => Math.min(255, v * 1.5 + 40) | 0;
          alpha = ah; col = [c3(r), c3(g), c3(b)];
        }
        // the unravelling, near the edge and out past it
        const am = amount(x, y);
        if (!col && am > 0 && l >= bar(x, y) && Math.random() < Math.pow(am, .8)) {
          const tone = .55 + .45 * Math.min(1, (l - thr) / Math.max(.01, top - thr));
          alpha = .9 * (tone + (1 - tone) * e) * (.35 + .65 * am) * (onImage + (1 - onImage) * e) * (d < 0 ? DIM + (1 - DIM) * e : 1);
          const c1 = v => Math.min(255, (v * 1.7 + 30) * (1 - e) + v * e) | 0;
          col = [c1(r), c1(g), c1(b)];
        }
        // accents over the picture: bright, shaped or colourful parts
        if (d < 0 && (l >= accentLum && F.energy[i] > eThr || chroma[i] >= accentChroma)) {
          const tone = .6 + .4 * Math.min(1, (l - accentLum) / Math.max(.01, top - accentLum));
          const a2 = .8 * tone * accents * (DIM + (1 - DIM) * e);
          if (a2 > alpha) {
            const c2 = v => Math.max(0, Math.min(255, ((l * 255 + (v - l * 255) * 1.3) * 1.3) * (1 - e) + v * e)) | 0;
            alpha = a2; col = [c2(r), c2(g), c2(b)];
          }
        }
        if (!col || alpha < .02) continue;
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${Math.min(1, alpha).toFixed(3)})`;
        ctx.fillText(ch, x, y);
      }
    }
  }
  return c;
}
