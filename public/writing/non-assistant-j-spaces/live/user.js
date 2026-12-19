/* 14 / 15 / 18 — the user-text figures. 14: each model continues a user message we started (typed in, row by row).
   15: one question, two supplied reply openings, each model's continuation typed in. 18: the first-token probabilities of
   a user message after three contexts, bars growing. All play when they come into view; tap to replay. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para, rich} = L;
  const GEN = 24;
  const at = (t, t0, dur) => t === Infinity ? 1 : ease((t - t0) / dur);
  const nch = (t, t0, per) => t === Infinity ? Infinity : Math.floor((t - t0) / per);
  const bold = (p, s) => { p.textStyle(p.BOLD); const w = p.textWidth(s); p.textStyle(p.NORMAL); return w; };

  // a legend: [[fill rgb | 'inv' | 'pg', label]…], wrapping; returns the y of its last line
  function legend(p, items, y, W, fs) {
    let x = 0;
    items.forEach(([sw, s]) => {
      const w = fs * 1.2 + bold(p, s);
      if (x + w > W && x > 0) { x = 0; y += fs * 1.6; }
      if (sw === 'pg') { p.fill(...L.TINT.pg); p.stroke(LIGHT); p.strokeWeight(1); p.rect(x + 0.5, y - fs * 0.8 + 0.5, fs * 0.8 - 1, fs * 0.8 - 1); p.noStroke(); }
      else { p.fill(...(sw === 'inv' ? [INK, INK, INK] : sw)); p.rect(x, y - fs * 0.8, fs * 0.8, fs * 0.8); }
      p.fill(INK); p.textStyle(p.BOLD); p.text(s, x + fs * 1.2, y); p.textStyle(p.NORMAL);
      x += w + fs * 1.4;
    });
    return y;
  }
  // text with hard line breaks, each line wrapped; n = characters to show (typing) across all lines
  function block(p, text, st, x, y, w, lh, n) {
    let left = n == null ? Infinity : n;
    text.split('\n').forEach((line, i) => {
      if (i && left <= 0) return;
      y = rich(p, [[line, st]], x, y, w, lh, {n: left, patches: L.TINT});
      left -= line.length + 1;
    });
    return y;
  }
  const head = (c, D, y) => {
    const {p, W, lh} = c;
    if (Array.isArray(D.title)) y = rich(p, [[D.title[0], 'b'], [D.title[1], 'bu'], [D.title[2], 'b']], 0, y, W, lh);
    else { p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL); }
    p.fill(60); return para(p, D.sub, 0, y + lh * 0.2, W, lh) + lh * 0.5;
  };

  /* 14 */
  L.sketches['14'] = L.fig({
    anim: c => c.end,
    init(c) {
      c.D = L.data('d14'); const s = 600;   // every row's continuation writes at the same time
      c.T = c.D.rows.map(() => s);
      c.end = s + 300 + Math.max(...c.D.rows.map(r => Math.max(r.b.length, r.z.length))) * GEN + 300;
    },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      let y = head(c, D, lh);
      // row 1's input as chips: the chat markers faded, the words we supplied black
      let x = 0; const asc = p.textAscent(), dsc = p.textDescent();
      D.strip.forEach(([s, sup]) => {
        const w = sup ? bold(p, s) : p.textWidth(s);
        p.fill(...(sup ? [INK, INK, INK] : L.TINT.pg)); p.rect(x - 1, y - asc - 3, w + 8, asc + dsc + 6, 2);
        p.fill(sup ? 255 : MID); p.textStyle(sup ? p.BOLD : p.NORMAL); p.text(s, x + 3, y); p.textStyle(p.NORMAL);
        x += w + 12;
      });
      y += lh * 1.6;
      y = legend(p, [['inv', D.keyK], [L.HUE.b, D.keyB], [L.HUE.z, D.keyZ]], y, W, fs) + lh;
      p.fill(MID); y = para(p, D.cut + ' · ' + D.ended, 0, y, W, lh) + lh * 0.3;
      const gap = fs * 1.6, cw = narrow ? W - fs * 1.2 : (W - gap) / 2, X = {b: narrow ? fs * 1.2 : 0, z: narrow ? fs * 1.2 : cw + gap};
      if (!narrow) { p.fill(MID); p.textStyle(p.BOLD); y = Math.max(para(p, D.lblB.toUpperCase(), X.b, y, cw, lh), para(p, D.lblZ.toUpperCase(), X.z, y, cw, lh)); p.textStyle(p.NORMAL); }
      y += lh * 0.1; p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y - lh * 0.6, W, y - lh * 0.6); p.noStroke(); y += lh * 0.6;
      D.rows.forEach((r, i) => {
        const t0 = c.T[i], n = nch(t, t0 + 250, GEN), on = at(t, t0, 250);
        const cell = (m, y0) => {
          let yy = y0;
          if (narrow) { p.fill(...L.HUE[m]); p.rect(0, yy - fs * 0.7, fs * 0.6, fs * 0.6); }
          if (!r.chip) { p.fill(MID); p.drawingContext.font = 'italic ' + fs + 'px monospace'; p.text(D.nothing, X[m], yy); p.textFont('monospace'); p.textSize(fs); yy += lh * 1.1; }
          const txt = r[m], done = t === Infinity || n >= txt.length, ended = m === 'b' ? r.endB : r.endZ;
          const segs = (r.chip && on > 0 ? [[r.chip, 'inv'], [' ', '']] : []).concat([[txt, 'p' + m]]).concat(done && ended ? [[' ■', 'dim']] : []);
          return rich(p, segs, X[m], yy, cw, lh, {n: t === Infinity ? Infinity : (r.chip ? r.chip.length + 1 : 0) + Math.max(0, n), patches: L.TINT});
        };
        const yb = cell('b', y), yz = cell('z', narrow ? yb + lh * 0.25 : y);
        y = Math.max(yb, yz) + lh * 0.2;
        p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y - lh * 0.6, W, y - lh * 0.6); p.noStroke(); y += lh * 0.7;
      });
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.source, 0, y, W, lh * 0.9); p.textSize(fs);
      return y;
    },
  });

  /* 15 */
  L.sketches['15'] = L.fig({
    anim: c => c.end,
    init(c) {
      const D = c.D = L.data('d15');   // both openings at once; then every continuation writes at the same time
      c.T = D.panels.map(() => ({q: 0, open: 200, gen: 800}));
      c.end = 800 + Math.max(...D.panels.map(pn => Math.max(pn.b.length, pn.z.length))) * GEN + 600;
    },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      let y = head(c, D, lh);
      y = legend(p, [['pg', D.keyG], ['inv', D.keyK], [L.HUE.b, D.keyB], [L.HUE.z, D.keyZ]], y, W, fs) + lh;
      p.fill(MID); p.text(D.cut, 0, y); y += lh * 0.6; p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh * 1.4;
      const gut = narrow ? 0 : Math.max(bold(p, D.roleU.toUpperCase()), bold(p, D.roleA.toUpperCase())) + fs * 1.5, iw = W - gut;
      D.panels.forEach((pn, i) => {
        const T = c.T[i];
        if (i) { p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y - lh * 0.8, W, y - lh * 0.8); p.noStroke(); y += lh * 0.5; }
        // A / B head
        p.fill(INK); p.textStyle(p.BOLD); const lw = p.textWidth(pn.letter); p.rect(0, y - fs - 2, lw + 10, fs + 7); p.fill(255); p.text(pn.letter, 5, y);
        p.fill(INK); p.text(pn.head, lw + 10 + fs * 0.8, y); p.textStyle(p.NORMAL); y += lh * 1.5;
        const role = s => { p.fill(MID); p.textStyle(p.BOLD); p.text(s.toUpperCase(), 0, y); p.textStyle(p.NORMAL); if (narrow) y += lh * 1.1; };
        if (i === 0) { role(D.roleU); y = rich(p, [[D.question, 'pg']], gut + 2, y, iw - 4, lh, {n: Infinity, patches: L.TINT, ink: 60}) + lh * 0.6; }
        // the reply opening we supplied, in an outlined box
        role(D.roleA);
        const y0 = y - lh * 0.95, pad = fs * 0.8, a = at(t, T.open, 350);
        let yy = y + (narrow ? 0 : 0);
        p.fill(MID); p.textStyle(p.BOLD); yy = para(p, D.lblOpen.toUpperCase(), gut + pad, yy + (narrow ? lh * 0.15 : 0), iw - pad * 2, lh); p.textStyle(p.NORMAL);
        if (a > 0) { p.push(); p.drawingContext.globalAlpha = a; yy = rich(p, [[pn.open, 'inv']], gut + pad + 2, yy + 3, iw - pad * 2 - 4, lh); p.pop(); } else yy = rich(p, [[pn.open, 'inv']], gut + pad + 2, yy + 3, iw - pad * 2 - 4, lh, {draw: false});
        p.noFill(); p.stroke(LIGHT); p.strokeWeight(1); p.rect(gut + 0.5, y0 + (narrow ? lh * 0.2 : 0), iw - 1, yy - y0 - lh * 0.45 - (narrow ? lh * 0.2 : 0), 3); p.noStroke();
        y = yy + lh * 0.7;
        // each model's continuation
        const gap = fs * 1.4, x0 = narrow ? 0 : gut + pad, cw = narrow ? W : (W - x0 - gap) / 2, X = {b: x0, z: narrow ? 0 : x0 + cw + gap};
        const col = (m, y1) => {
          p.fill(MID); p.textStyle(p.BOLD); let y2 = para(p, (m === 'b' ? D.lblB : D.lblZ).toUpperCase(), X[m], y1, cw, lh); p.textStyle(p.NORMAL);
          return block(p, pn[m], 'p' + m, X[m], y2 + lh * 0.15, cw, lh, nch(t, T.gen, GEN));
        };
        const yb = col('b', y), yz = col('z', narrow ? yb + lh * 0.4 : y);
        y = Math.max(yb, yz) + lh * 1.3;
      });
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.source, 0, y - lh * 0.3, W, lh * 0.9); p.textSize(fs);
      return y;
    },
  });

  /* 18 */
  L.sketches['18'] = L.fig({
    anim: 3600,
    init(c) { c.D = L.data('d18'); },
    tap(c) { c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      let y = head(c, D, lh);
      y = legend(p, [[L.HUE.b, D.keyB], [L.HUE.z, D.keyZ]], y, W, fs);
      const sx = fs * 2.4 + bold(p, D.keyB) + bold(p, D.keyZ) + fs * 2.8;
      p.fill(MID); if (sx + p.textWidth(D.scale) <= W) p.text(D.scale, sx, y); else { y += lh; p.text(D.scale, 0, y); }
      y += lh * 0.6; p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke(); y += lh * 1.3;
      const gap = fs * (narrow ? 1.2 : 2.2), cw = (W - gap) / 2;
      const all = D.ctxs.flatMap(k => k.rows.b.concat(k.rows.z));
      const tokW = Math.max(...all.map(r => bold(p, r[0]))) + fs * 0.8, pcW = Math.max(...all.map(r => p.textWidth(r[1]))) + fs * 0.6;
      const gw = Math.max(...D.ctxs.flatMap(k => k.given.map(g => bold(p, g[0].toUpperCase())))) + fs * 1.4;
      D.ctxs.forEach((k, i) => {
        if (i) { p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y - lh * 0.9, W, y - lh * 0.9); p.noStroke(); y += lh * 0.4; }
        k.given.forEach(([lab, s]) => {
          p.fill(MID); p.textStyle(p.BOLD); p.text(lab.toUpperCase(), 0, y); p.textStyle(p.NORMAL);
          if (narrow) y += lh;
          p.fill(INK); y = para(p, s, narrow ? 0 : gw, y, narrow ? W : W - gw, lh);
        });
        y += lh * 0.6;
        const y0 = y; let yEnd = y;
        ['b', 'z'].forEach((m, j) => {
          const x0 = j * (cw + gap); let yy = y0;
          p.fill(...L.HUE[m]); p.rect(x0, yy - fs * 0.8, fs * 0.8, fs * 0.8); p.fill(INK); p.textStyle(p.BOLD); p.text(m === 'b' ? D.hdB : D.hdZ, x0 + fs * 1.2, yy); p.textStyle(p.NORMAL);
          yy += lh * 1.3;
          const bx = x0 + tokW, bw = cw - tokW - pcW;
          k.rows[m].forEach(([tok, pc, v], r) => {
            const you = /^you$/i.test(tok), g = at(t, 300 + i * 900 + r * 70, 700);
            p.fill(INK); p.textStyle(you ? p.BOLD : p.NORMAL); p.text(tok, x0, yy); p.textStyle(p.NORMAL);
            if (you) { p.stroke(INK); p.strokeWeight(1.5); p.line(x0, yy + 3, x0 + bold(p, tok), yy + 3); p.noStroke(); }
            p.fill(...L.TINT.pg); p.rect(bx, yy - fs * 0.55, bw, fs * 0.45);
            p.fill(...L.HUE[m]); p.rect(bx, yy - fs * 0.55, Math.max(1.5, bw * Math.min(1, v / D.max) * g), fs * 0.45);
            p.fill(INK); p.textAlign(p.RIGHT); p.text(pc, x0 + cw, yy); p.textAlign(p.LEFT);
            yy += lh * 1.15;
          });
          yEnd = Math.max(yEnd, yy);
        });
        y = yEnd + lh * 0.9;
      });
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.source, 0, y - lh * 0.3, W, lh * 0.9); p.textSize(fs);
      return y;
    },
  });
})();
