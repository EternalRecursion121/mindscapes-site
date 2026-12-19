/* 22 — how alike the readings are across the whole chat: every chat token (rows) at every layer (columns), for three pairs
   of models. The columns fill in from layer 0 to 33, then "out"; then the reply row's frame and the question-token boxes.
   Move or drag over a grid to follow one cell through all three pairs; tap the token labels to replay. No values printed. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para} = L;
  const COL = {b: [232, 102, 58], p: [31, 174, 122], z: [43, 123, 214]};
  const NAME = {b: 'Base', p: 'Base + prompt', z: 'Zero'};
  const PER = 55, T0 = 300;
  // the static's ink ramp: #f3f2ee to #1f1f1d, linear in OKLab lightness
  const s2l = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), l2s = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  function hex2oklab(h) {
    const [r, g, b] = [1, 3, 5].map(i => s2l(parseInt(h.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
      s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function oklab2rgb([Lk, a, b]) {
    const l = (Lk + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (Lk - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (Lk - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]
      .map(c => Math.round(255 * Math.min(1, Math.max(0, l2s(c)))));
  }
  const R0 = hex2oklab('#f3f2ee'), R1 = hex2oklab('#1f1f1d');
  const ramp = v => oklab2rgb(R0.map((x, i) => x + (R1[i] - x) * Math.min(1, Math.max(0, v))));
  const kit = (tk, j) => {
    const t = tk[j];
    if (t === '<|im_start|>') return ['⟨start⟩', true];
    if (t === '<|im_end|>') return ['⟨end⟩', true];
    if (['user', 'assistant', 'system'].includes(t) && tk[j - 1] === '<|im_start|>') return [t + ':', true];
    if (t === '\n') return j === tk.length - 1 ? ['reply ▮', true] : ['⏎', true];
    return [t.replace(/^ +/, ''), false];
  };
  const dashed = (p, dash, f) => { p.drawingContext.setLineDash(dash); f(); p.drawingContext.setLineDash([]); };
  L.sketches['22'] = L.fig({
    anim: T0 + 35 * PER + 1400,
    init(c) { c.D = L.data('d22'); c.cur = null; },
    tap(c, x) { if (x < c.G - 2) { c.cur = null; c.restart(); } },
    scrub(c, x, y) {
      if (c.G == null || x < c.G - 2) return;
      const Lr = x > c.OUTX - c.pitch ? 34 : L.clamp(Math.round((x - c.PX0) / c.pitch), 0, 33);
      let j = null; c.grids.forEach(g => { if (y >= g.top - 2 && y < g.top + 13 * c.RP) j = L.clamp(Math.floor((y - g.top) / c.RP), 0, 12); });
      c.cur = {L: Lr, j};
    },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c, X = D.txt;
      const at = (a, dur) => t === Infinity ? 1 : ease((t - a) / dur);
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + D.prompt + '”', 0, y, W, lh); p.textStyle(p.NORMAL);
      p.fill(60); y = para(p, X.title, 0, y, W, lh) + lh * 0.4;
      // key: the ramp with its ends in words, the question-token box, the dotted cell
      const sw = fs * 1.4, sh = fs * 0.85, bw = narrow ? 0 : 120;
      const one = p.textWidth(X.endLo) + bw + p.textWidth(X.endHi) + fs * 1.2;
      if (!narrow && one <= W) {
        p.fill(60); p.text(X.endLo, 0, y); let x = p.textWidth(X.endLo) + fs * 0.6;
        for (let i = 0; i < 60; i++) { p.fill(...ramp(i / 59)); p.rect(x + (bw * i) / 60, y - sh, bw / 60 + 0.4, sh); }
        x += bw + fs * 0.6; p.fill(60); p.text(X.endHi, x, y); y += lh;
      } else {
        [[0, X.endLo], [1, X.endHi]].forEach(([v, s]) => {
          p.fill(...ramp(v)); p.rect(0, y - sh, sw, sh);
          p.fill(60); y = para(p, s, sw + fs * 0.6, y, W - sw - fs * 0.6, lh);
        });
      }
      p.noFill(); p.stroke(INK); p.strokeWeight(1.3); dashed(p, [3.5, 2.5], () => p.rect(0.5, y - sh - 1, sw, sh + 1)); p.noStroke();
      p.fill(60); y = para(p, X.keyBox, sw + fs * 0.6, y, W - sw - fs * 0.6, lh);
      p.fill(...ramp(0.8)); p.rect(0, y - sh, sw, sh); p.fill(255, 255, 255, 150); p.circle(sw / 2, y - sh / 2, 2.6);
      p.fill(60); y = para(p, X.keyHollow, sw + fs * 0.6, y, W - sw - fs * 0.6, lh);
      y += lh * 0.5;
      // geometry: the token labels' gutter, layers 0–33, a gap, then "out"
      const cs = fs * 0.78; p.textSize(cs); p.textStyle(p.BOLD);
      const G = Math.max(...D.tokens.map((_, j) => p.textWidth(kit(D.tokens, j)[0]))) + 8 + fs * 0.5; p.textStyle(p.NORMAL); p.textSize(fs);
      // "out" sits a gap after layer 33, wide enough that the labels "33" and "out" never touch, and inside the right edge
      p.textSize(fs * 0.85); p.textStyle(p.BOLD); const oh = p.textWidth('out') / 2, k33 = p.textWidth('33') / 2 + oh + fs * 0.5; p.textStyle(p.NORMAL); p.textSize(fs);
      let e = oh + 2, pitch = (W - e - G) / 36.1;
      if (2.6 * pitch < k33) pitch = (W - e - G - k33) / 33.5;
      e = Math.max(e, pitch / 2 + 1);
      const CW = pitch - 1, RP = narrow ? 12 : 15, CH = RP - 1;
      const PX0 = G + pitch / 2, OUTX = W - e, lx = Lr => Lr === 34 ? OUTX : PX0 + Lr * pitch, cx = Lr => lx(Lr) - CW / 2;
      Object.assign(c, {G, pitch, PX0, OUTX, RP}); c.grids = [];
      const aFrame = at(T0 + 35 * PER + 300, 500);
      D.pairs.forEach((P, pi) => {
        if (pi === 1) { p.stroke(INK); p.strokeWeight(0.8); dashed(p, [4, 3], () => p.line(0, y - lh * 0.75, W, y - lh * 0.75)); p.noStroke(); }
        // heading: the pair's names
        const sq = fs * 0.75; let hx = 0;
        [[P.a, true], ['vs', false], [P.b, true]].forEach(([k, isName]) => {
          if (isName) { p.fill(...COL[k]); p.rect(hx, y - sq, sq, sq); hx += sq + fs * 0.4; p.fill(INK); p.textStyle(p.BOLD); p.text(NAME[k], hx, y); hx += p.textWidth(NAME[k]) + fs * 0.6; p.textStyle(p.NORMAL); }
          else { p.fill(MID); p.text(k, hx, y); hx += p.textWidth(k) + fs * 0.6; }
        });
        y += lh * 0.55;
        const top = y; c.grids.push({top});
        for (let j = 0; j < 13; j++) {
          const ry = top + j * RP, [lab, tpl] = kit(D.tokens, j), read = j === D.reply, on = c.cur && c.cur.j === j;
          // the token's chip, right-aligned against the grid
          p.textSize(cs); p.textStyle(read || on ? p.BOLD : p.NORMAL);
          const w = p.textWidth(lab) + 8, x0 = G - fs * 0.5 - w, base = ry + CH / 2 + cs * 0.36;
          if (read) p.fill(INK); else if (tpl) p.fill(242, 241, 238); else { p.fill(255); p.stroke(on ? INK : LIGHT); p.strokeWeight(1); }
          p.rect(x0 + 0.5, ry + 0.5, w - 1, CH - 1, 2); p.noStroke();
          p.fill(read ? 255 : tpl && !on ? MID : INK); p.textAlign(p.CENTER); p.text(lab, x0 + w / 2, base); p.textAlign(p.LEFT);
          p.textStyle(p.NORMAL); p.textSize(fs);
          // the cells, filling in layer by layer
          for (let Lr = 0; Lr <= 34; Lr++) {
            const a = at(T0 + Lr * PER + (Lr === 34 ? 200 : 0), 220); if (a <= 0) break;
            const v = P.v[j][Lr], col = ramp(v);
            p.fill(255 + (col[0] - 255) * a, 255 + (col[1] - 255) * a, 255 + (col[2] - 255) * a); p.rect(cx(Lr), ry, CW, CH);
            if (P.s[j][Lr] && v >= D.dotMin) { p.fill(255, 255, 255, 150 * a); p.circle(lx(Lr), ry + CH / 2, narrow ? 2 : 2.6); }
          }
        }
        const bot = top + 13 * RP - 1;
        c.grids[pi].bot = bot;
        if (aFrame > 0) {
          p.push(); p.drawingContext.globalAlpha = aFrame;
          // the read row (the reply start), framed in ink
          const ry = top + D.reply * RP; p.noFill(); p.stroke(INK); p.strokeWeight(1.6);
          p.rect(cx(0) - 1.3, ry - 1.3, OUTX + CW / 2 - cx(0) + 2.6, CH + 2.6);
          // the question-token region
          const B = D.box[P.key];
          if (B) { const [j0, j1, L0, L1] = B; p.strokeWeight(1.3); dashed(p, [3.5, 2.5], () => p.rect(cx(L0) - 1.5, top + j0 * RP - 1.5, lx(L1) + CW / 2 - cx(L0) + 3, (j1 - j0 + 1) * RP - 1 + 3)); }
          p.noStroke(); p.pop();
        }
        // the cursor: its column in every pair, its cell outlined
        if (c.cur) {
          p.noFill(); p.stroke(INK); p.strokeWeight(1);
          p.rect(cx(c.cur.L) - 1, top - 1, CW + 2, 13 * RP + 1);
          if (c.cur.j != null) { p.strokeWeight(2); p.rect(cx(c.cur.L) - 1.5, top + c.cur.j * RP - 1.5, CW + 3, CH + 3); }
          p.noStroke();
        }
        // the layer axis
        const ty = bot + lh * 0.85; p.textSize(fs * 0.85); p.textAlign(p.CENTER);
        const cl = c.cur ? c.cur.L : null;
        [0, 4, 8, 12, 16, 20, 24, 28, 33].forEach(m => { if (cl != null && cl < 34 && Math.abs(m - cl) < 3 && m !== cl) return; p.fill(m === cl ? INK : MID); p.textStyle(m === cl ? p.BOLD : p.NORMAL); p.text(m, lx(m), ty); p.textStyle(p.NORMAL); });
        if (cl != null && cl < 34 && ![0, 4, 8, 12, 16, 20, 24, 28, 33].includes(cl)) { p.fill(INK); p.textStyle(p.BOLD); p.text(cl, lx(cl), ty); p.textStyle(p.NORMAL); }
        p.fill(INK); p.textStyle(p.BOLD); p.text('out', OUTX, ty); p.textStyle(p.NORMAL);
        p.textAlign(p.LEFT); p.textSize(fs);
        y = ty + lh * (pi < 2 ? 1.75 : 0.4);
      });
      // axis name and the out note, under the last grid
      y += lh * 0.8; p.textSize(fs * 0.9); p.fill(60);
      const midX = (PX0 + lx(33)) / 2, aw = p.textWidth('layer →'), nw = p.textWidth(X.out);
      p.textAlign(p.CENTER); p.text('layer →', midX, y); p.textAlign(p.LEFT);
      if (midX + aw / 2 + fs * 1.5 > W - nw) y += lh;
      p.textAlign(p.RIGHT); p.text(X.out, W, y); p.textAlign(p.LEFT); p.textSize(fs);
      y += lh * 1.3;
      p.fill(60); y = para(p, X.exact, 0, y, W, lh);
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, X.source, 0, y, W, lh * 0.9); p.textSize(fs);
      return y;
    },
  });
})();
