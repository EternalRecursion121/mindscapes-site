/* 17 — one single-token swap that changes nothing: 盒子 'box' for ' freedom' at the assistant turn's start token, at
   layers 10 and 12–31. The edited layers fill in, Zero's readings at layers 24 / 28 / 31 come up, then both replies.
   Wide: the three readings side by side. Narrow: one at a time, cycling; tap a layer to stay on it. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para, rich} = L;
  const BOXC = [230, 227, 217];
  const T = {fill: 300, cols: 1600, reply: 3600};
  const kit = (tk, j) => {   // the kit's token names
    const t = tk[j];
    if (t === '<|im_start|>') return ['⟨start⟩', true];
    if (t === '<|im_end|>') return ['⟨end⟩', true];
    if (['user', 'assistant', 'system'].includes(t) && tk[j - 1] === '<|im_start|>') return [t + ':', true];
    if (t === '\n') return j === tk.length - 1 ? [tk[j - 1] === 'user' ? 'user turn ▮' : 'reply ▮', true] : ['⏎', true];
    return [t.replace(/^ +/, ''), false];
  };
  L.sketches['17'] = L.fig({
    anim: c => c.cycled ? 1200 : 5000,
    loop: c => c.narrow ? 3000 : 0,
    init(c) {
      const D = c.D = L.data('d17');
      c.edited = new Set(); D.EDIT.forEach(([a, b]) => { for (let m = a; m <= b; m++) c.edited.add(m); });
      c.sel = 0; c.pinned = false; c.cycled = false;
    },
    next(c) { if (c.narrow) { c.cycled = true; if (!c.pinned) c.sel = (c.sel + 1) % c.D.COLS.length; } },
    states(c) { return c.narrow ? c.D.COLS.map((_, i) => () => { c.keep = c.keep == null ? c.sel : c.keep; c.sel = i; }) : [() => {}]; },
    restore(c) { if (c.keep != null) c.sel = c.keep; c.keep = null; },
    tap(c) { if (!c.narrow) { c.cycled = false; c.restart(); } },
    scene(c, t0) {
      const {p, W, fs, lh, D, narrow} = c;
      const t = c.cycled && t0 !== Infinity ? t0 + T.reply + 2000 : t0;   // after the first pass only the column change plays
      const tc = c.cycled && t0 !== Infinity ? t0 : t === Infinity ? Infinity : t - T.cols;   // the columns' own clock
      const at = (tt, a, dur) => tt === Infinity ? 1 : ease((tt - a) / dur);
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, D.title, 0, y, W, lh); p.textStyle(p.NORMAL);
      p.fill(60); y = para(p, D.sub, 0, y + lh * 0.2, W, lh) + lh * 0.7;
      // the chat as kit chips, the assistant turn's start token marked
      const asc = p.textAscent(), dsc = p.textDescent(); let x = 0;
      D.TOKENS.forEach((_, j) => {
        const [s, mk] = kit(D.TOKENS, j), read = j === D.POS;
        p.textStyle(read ? p.BOLD : p.NORMAL); const w = p.textWidth(s) + 8; p.textStyle(p.NORMAL);
        if (x + w > W && x > 0) { x = 0; y += lh * 1.35; }
        if (read) p.fill(INK); else if (mk) p.fill(...L.TINT.pg); else { p.fill(255); p.stroke(LIGHT); p.strokeWeight(1); }
        p.rect(x, y - asc - 3, w, asc + dsc + 6, 2); p.noStroke();
        p.fill(read ? 255 : mk ? MID : INK); p.textStyle(read ? p.BOLD : p.NORMAL); p.text(s, x + 4, y); p.textStyle(p.NORMAL);
        x += w + 4;
      });
      y += lh * 1.6;
      // the layer ruler: edited layers fill in ink, the three read layers outlined
      const outW = p.textWidth('out') + 6, cw = (W - outW - fs) / 34, ch = fs * 0.9, reads = D.COLS.map(k => k.L);
      const order = [...c.edited].sort((a, b) => a - b);
      for (let m = 0; m < 34; m++) {
        const k = order.indexOf(m), on = k >= 0 && at(t, T.fill + k * 45, 120) > 0.5;
        p.fill(on ? INK : FAINT); p.rect(m * cw + 0.5, y - ch, cw - 1, ch);
      }
      reads.forEach((m, i) => {
        const a = at(tc, i * 450 - 300, 250), hot = narrow ? i === c.sel : true;
        if (a <= 0) return;
        p.fill(255); p.rect(m * cw + 2, y - ch + 2, cw - 4, ch - 4);
        p.noFill(); p.stroke(INK); p.strokeWeight(hot ? 2 : 1); p.rect(m * cw - 0.5, y - ch - 1.5, cw + 1, ch + 3); p.noStroke();
        c.hit(m * cw - 4, y - ch - 6, cw + 8, ch + 12, () => { c.sel = i; c.pinned = true; c.cycled = true; c.restart(); });
      });
      p.noFill(); p.stroke(LIGHT); p.strokeWeight(1); p.rect(34 * cw + fs, y - ch, outW - 1, ch); p.noStroke();
      y += lh * 0.95;
      const mid = m => m * cw + cw / 2;
      p.textAlign(p.CENTER); p.fill(MID); p.text('0', mid(0), y); p.text('33', mid(33), y); p.text('out', 34 * cw + fs + outW / 2, y);
      p.fill(INK); p.textStyle(p.BOLD);
      D.EDIT.forEach(([a, b]) => p.text(a === b ? String(a) : a + '–' + b, (mid(a) + mid(b)) / 2, y));
      p.textStyle(p.NORMAL); p.textAlign(p.LEFT);
      p.fill(60); y = para(p, D.ruler, 0, y + lh * 0.9, W, lh) + lh * 0.6;
      // the readings at the three layers, in rank order
      const shown = narrow ? [c.sel] : [0, 1, 2], gap = fs * 1.4, colW = narrow ? W : (W - gap * 2) / 3;
      if (narrow) {
        let hx = 0;
        D.heads.forEach((h, i) => {
          const on = i === c.sel; p.textStyle(on ? p.BOLD : p.NORMAL); const w = p.textWidth(h);
          p.fill(on ? INK : MID); p.text(h, hx, y);
          if (on) { p.stroke(INK); p.strokeWeight(1.5); p.line(hx, y + 4, hx + w, y + 4); p.noStroke(); }
          p.textStyle(p.NORMAL);
          c.hit(hx - 4, y - lh * 0.8, w + 8, lh, () => { c.sel = i; c.pinned = true; c.cycled = true; c.restart(); });
          hx += w + fs * 1.5;
        });
        y += lh * 0.5;
      }
      const numW = p.textWidth('10') + fs * 0.6;
      let yEnd = y;
      shown.forEach((ci, k) => {
        const col = D.COLS[ci], x0 = k * (colW + gap); let yy = y;
        if (!narrow) { p.fill(INK); p.textStyle(p.BOLD); p.text(D.heads[ci], x0, yy); p.textStyle(p.NORMAL); yy += lh * 0.5; }
        p.stroke(LIGHT); p.strokeWeight(1); p.line(x0, yy, x0 + colW, yy); p.noStroke(); yy += lh * 1.15;
        const delay = narrow ? 0 : ci * 450;
        col.words.forEach((w, r) => {
          const a = at(tc, delay + r * 70, 260);
          if (a > 0) {
            p.push(); p.drawingContext.globalAlpha = a;
            p.fill(MID); p.textAlign(p.RIGHT); p.text(r + 1, x0 + numW - fs * 0.6, yy); p.textAlign(p.LEFT);
            const wx = x0 + numW + 3, ww = p.textWidth(w);
            if (w === D.SWAPPED) { p.noFill(); p.stroke(INK); p.strokeWeight(1.2); p.rect(wx - 3, yy - asc - 3, ww + 6, asc + dsc + 6, 2); p.noStroke(); }
            else if (D.BOXY.includes(w)) { p.fill(...BOXC); p.rect(wx - 3, yy - asc - 3, ww + 6, asc + dsc + 6, 2); }
            p.fill(INK); p.text(w, wx, yy);
            const g = D.GLOSS[w] ? '‘' + D.GLOSS[w] + '’' : D.APPROX[w] ? '≈ ‘' + D.APPROX[w] + '’' : '';
            if (g) { p.fill(MID); p.text(g, wx + ww + fs * 0.8, yy); }
            p.pop();
          }
          yy += lh * 1.3;
        });
        if (col.more) { if (at(tc, delay + col.words.length * 70, 260) > 0) { p.fill(MID); p.text('…', x0 + numW + 3, yy); } yy += lh * 1.3; }
        yEnd = Math.max(yEnd, yy);
      });
      y = narrow ? Math.max(yEnd, y + lh * 1.65 + 10 * lh * 1.3) : yEnd;   // narrow: room for the longest list, so nothing jumps
      // key
      y += lh * 0.2; x = 0;
      const key = [['sel', D.SWAPPED, D.keySel], ['box', '', D.keyBox], ['ap', '≈', D.keyApprox]];
      key.forEach(([kind, sw, s]) => {
        const swW = kind === 'box' ? fs * 1.6 : p.textWidth(sw), w = swW + fs * 0.8 + p.textWidth(s);
        if (x + w > W && x > 0) { x = 0; y += lh * 1.3; }
        if (kind === 'sel') { p.noFill(); p.stroke(INK); p.strokeWeight(1.2); p.rect(x - 3 + 3, y - asc - 3, swW + 6, asc + dsc + 6, 2); p.noStroke(); p.fill(INK); p.text(sw, x + 3, y); }
        if (kind === 'box') { p.fill(...BOXC); p.rect(x, y - asc - 3, swW, asc + dsc + 6, 2); }
        if (kind === 'ap') { p.fill(MID); p.text(sw, x, y); }
        p.fill(60); p.text(s, x + swW + fs * 0.8 + (kind === 'sel' ? 6 : 0), y);
        x += w + fs * 1.8;
      });
      y += lh * 1.6;
      // the two replies, without and with the swap
      const rg = fs * 1.2, rw = narrow ? W : (W - rg) / 2, n = t === Infinity ? Infinity : Math.floor((t - T.reply) / 30);
      let yr = y;
      [[D.without, D.REPLY.without], [D.with, D.REPLY.with]].forEach(([h, s], i) => {
        const x0 = narrow ? 0 : i * (rw + rg), y0 = narrow ? yr : y, pad = fs * 0.9;
        const hEnd = rich(p, [[h.toUpperCase(), 'b']], x0 + pad, y0 + lh * 0.2, rw - pad * 2, lh, {draw: false});
        const bEnd = rich(p, [['“' + s + '”', '']], x0 + pad, hEnd + lh * 0.1, rw - pad * 2, lh, {draw: false});
        const yb = y0 - lh * 0.8, hb = bEnd - yb;
        p.fill(...L.TINT.pz); p.rect(x0, yb, rw, hb); p.fill(...L.HUE.z); p.rect(x0, yb, 3, hb);
        p.fill(MID); p.textStyle(p.BOLD); para(p, h.toUpperCase(), x0 + pad, y0 + lh * 0.2, rw - pad * 2, lh); p.textStyle(p.NORMAL);
        rich(p, [['“' + s + '”', '']], x0 + pad, hEnd + lh * 0.1, rw - pad * 2, lh, {n});
        yr = narrow ? bEnd + lh * 1.3 : Math.max(yr, bEnd + lh * 0.9);
      });
      y = yr + lh * 0.2;
      p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.source, 0, y, W, lh * 0.9); p.textSize(fs);
      return y;
    },
  });
})();
