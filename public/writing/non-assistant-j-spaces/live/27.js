/* 27 — Base + prompt's replies next to Zero's: each types in, then the runs copied from the character prompt (four or
   more words in a row) light up. Plays when it comes into view; tap to replay. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, ease, para, rich} = L;
  const P = [31, 174, 122], COPY = [203, 236, 220], GEN = 14;
  L.sketches['27'] = L.fig({
    anim: c => c.end,
    init(c) {
      c.D = L.data('d27'); let s = 300;
      c.T = c.D.cards.map(k => { const t0 = s; s += Math.max(k.p.text.length, k.z.text.length) * GEN + 500; return t0; });
      c.hl = s; c.end = s + 1600;
    },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      const lit = t === Infinity ? 1 : ease((t - c.hl) / 900);
      let y = lh;
      // key: the copy patch, then the two model labels
      p.fill(...COPY); p.rect(0, y - fs * 0.85, fs * 1.6, fs * 0.95); p.fill(60); y = para(p, D.key, fs * 2.2, y, W - fs * 2.2, lh) + lh * 0.4;
      const gap = fs * 1.8, cw = narrow ? W : (W - gap) / 2, X = {p: 0, z: narrow ? 0 : cw + gap};
      const lab = (m, x, yy) => { p.fill(...(m === 'p' ? P : L.HUE.z)); p.rect(x, yy - fs * 0.8, fs * 0.8, fs * 0.8); p.fill(60); p.textStyle(p.BOLD); p.text(m === 'p' ? D.model_p : D.model_z, x + fs * 1.2, yy); p.textStyle(p.NORMAL); };
      if (!narrow) { lab('p', X.p, y); lab('z', X.z, y); y += lh * 0.5; p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh * 1.3; }
      else y += lh * 0.2;
      const blend = a => COPY.map((v, i) => 255 + (v - 255) * a);
      D.cards.forEach((k, i) => {
        if (i) { p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y - lh * 0.9, W, y - lh * 0.9); p.noStroke(); y += lh * 0.3; }
        p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + k.q + '”', 0, y, W, lh); p.textStyle(p.NORMAL); y += lh * 0.3;
        const n = t === Infinity ? Infinity : Math.floor((t - c.T[i]) / GEN);
        const cell = (m, y0) => {
          let yy = y0;
          if (narrow) { lab(m, 0, yy); yy += lh * 1.1; }
          const r = k[m], segs = []; let a = 0;
          r.spans.forEach(([s, e]) => { if (s > a) segs.push([r.text.slice(a, s), '']); segs.push([r.text.slice(s, e), 'cp']); a = e; });
          if (a < r.text.length) segs.push([r.text.slice(a), '']);
          if (r.cut && (t === Infinity || n >= r.text.length)) segs.push(['…', 'dim']);
          return rich(p, segs, X[m], yy, cw, lh, {n, patches: lit > 0 ? {cp: blend(lit)} : {}});
        };
        const yp = cell('p', y), yz = cell('z', narrow ? yp + lh * 0.4 : y);
        y = Math.max(yp, yz) + lh * 1.2;
      });
      return y - lh * 0.6;
    },
  });
})();
