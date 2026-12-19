/* 24 / 25 — the strongest word in the lens reading at each layer, three columns side by side (24: Zero through its three
   lens fits; 25: Base, Base + prompt, Zero). The layers come in top to bottom, then the shared words light up.
   Tap a word to mark every layer and column where it is the top word; tap it again, or anywhere else, to clear and replay. */
(function () {
  const L = window.LIVE, {INK, MID, LIGHT, FAINT, ease, para, rich} = L;
  const SW = {b: [232, 102, 58], p: [31, 174, 122], z: [43, 123, 214], f: [43, 123, 214], c: [43, 123, 214]};
  const SH = [225, 235, 248], ZEB = [246, 245, 242];
  const ROW = 55, T0 = 500;
  const chipLab = (tk, j) => {
    const t = tk[j];
    if (t === '<|im_start|>') return '⟨start⟩'; if (t === '<|im_end|>') return '⟨end⟩';
    if (t === '\n') return j === tk.length - 1 ? 'reply ▮' : '⏎';
    return j > 0 && tk[j - 1] === '<|im_start|>' ? t + ':' : t.replace(/^ +/, '');
  };
  // a cell's lines: the word (cut by characters if it is wider than the column), its gloss after it if it fits, else below
  function cellLines(p, cell, w, fs) {
    p.textStyle(cell.sh ? p.BOLD : p.NORMAL);
    const out = []; let cur = '', sz = 1;
    const full = p.textWidth(cell.w);
    if (full > w && full * 0.85 <= w) sz = w / full;   // a little too wide: set it a touch smaller rather than break it
    else for (const ch of Array.from(cell.w)) { if (cur && p.textWidth(cur + ch) > w) { out.push({t: cur, word: true}); cur = ch; } else cur += ch; }
    if (sz < 1) cur = cell.w;
    out.push({t: cur, word: true, sz});
    const last = out[out.length - 1], lw = p.textWidth(last.t) * sz; p.textStyle(p.NORMAL);
    if (cell.g) {
      const g = '‘' + cell.g + '’'; p.textSize(fs * 0.85); const gw = p.textWidth(g);
      if (lw + fs * 0.5 + gw <= w) { last.g = g; last.gx = lw + fs * 0.5; }
      else L.wrap(p, g, w).forEach(s => out.push({t: s, word: false}));
      p.textSize(fs);
    }
    return out;
  }
  const make = id => L.fig({
    anim: () => T0 + 34 * ROW + 900,
    init(c) { c.D = L.data('d' + id); c.markKey = null; },
    tap(c) { c.markKey = null; c.restart(); },
    scene(c, t) {
      const {p, W, fs, lh, D, narrow} = c;
      const at = (a, dur) => t === Infinity ? 1 : ease((t - a) / dur);
      let y = lh;
      p.fill(INK); p.textStyle(p.BOLD); y = para(p, '“' + D.question + '”', 0, y, W, lh); p.textStyle(p.NORMAL);
      y += lh * 0.25;
      // where it was read: … and the chat's last four tokens, the read one white on black
      const asc = p.textAscent(), dsc = p.textDescent();
      p.fill(MID); p.text('…', 0, y); let x = p.textWidth('…') + fs * 0.6;
      D.tokens.forEach((_, j) => {
        const s = chipLab(D.tokens, j), read = j === D.pos;
        p.textStyle(read ? p.BOLD : p.NORMAL); const w = p.textWidth(s) + 8;
        if (read) p.fill(INK); else p.fill(242, 241, 238);
        p.rect(x, y - asc - 3, w, asc + dsc + 6, 2);
        p.fill(read ? 255 : MID); p.text(s, x + 4, y); p.textStyle(p.NORMAL);
        x += w + 4;
      });
      y += lh * 1.5;
      // key
      const sq = fs * 0.8;
      p.fill(INK); p.rect(0, y - sq, sq, sq);
      p.fill(60); y = para(p, D.keyRead, sq + fs * 0.6, y, W - sq - fs * 0.6, lh);
      y = para(p, D.keyRow, 0, y, W, lh);
      y = rich(p, [['   ', 'sh'], [' ' + D.keyShared + ' · ', ''], [D.keyWeak, 'dim']], 0, y, W, lh, {patches: {sh: SH}, ink: 60});
      if (D.lens) { p.fill(MID); p.textSize(fs * 0.85); y = para(p, D.lens, 0, y, W, lh * 0.9); p.textSize(fs); }
      y += lh * 0.6;
      // heads
      const lcol = p.textWidth(D.layerHead) + fs * 0.7, gap = fs * 0.9, cw = (W - lcol - gap * 2) / 3, X = i => lcol + i * (cw + gap);
      if (D.sup) {
        p.fill(...SW.z); p.rect(X(0), y - sq, sq, sq);
        p.fill(MID); p.textStyle(p.BOLD); y = para(p, D.sup, X(0) + sq + fs * 0.5, y, W - X(0) - sq - fs * 0.5, lh); p.textStyle(p.NORMAL);
        y += lh * 0.1;
      }
      p.fill(MID); p.text(D.layerHead, 0, y);
      let yh = y;
      D.heads.forEach((h, i) => {
        const sw = !D.sup, hx = X(i) + (sw ? sq + fs * 0.5 : 0);
        if (sw) { p.fill(...SW[D.cols[i]]); p.rect(X(i), y - sq, sq, sq); }
        p.fill(D.sup ? INK : MID); p.textStyle(p.BOLD); yh = Math.max(yh, para(p, h, hx, y, X(i) + cw - hx, lh) - lh); p.textStyle(p.NORMAL);
      });
      y = yh + lh * 0.45; p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke();
      // rows: layers 0–33
      const lhr = Math.round(fs * 1.45), padT = fs * 1.12, tSh = at(T0 + 34 * ROW + 200, 500);
      D.rows.forEach((row, li) => {
        const cells = row.map(cell => cellLines(p, cell, cw, fs));
        const rh = Math.max(...cells.map(ls => ls.length)) * lhr + fs * 0.35, top = y, a = at(T0 + li * ROW, 260);
        if (li % 2 === 0) { p.fill(...ZEB); p.rect(0, top, W, rh); }
        if (a > 0) {
          p.push(); p.drawingContext.globalAlpha = a;
          p.fill(MID); p.text(li, 2, top + padT);
          row.forEach((cell, i) => {
            const on = c.markKey != null && cell.key === c.markKey, dim = c.markKey != null && !on;
            p.push(); if (dim) p.drawingContext.globalAlpha = a * 0.3;
            cells[i].forEach((ln, k) => {
              const by = top + padT + k * lhr;
              if (ln.word) {
                if (ln.sz) p.textSize(fs * ln.sz);
                p.textStyle(cell.sh ? p.BOLD : p.NORMAL); const tw = p.textWidth(ln.t); p.textStyle(p.NORMAL); p.textSize(fs);
                let bw = tw; if (ln.g) { p.textSize(fs * 0.85); bw = ln.gx + p.textWidth(ln.g); p.textSize(fs); }
                if (cell.sh && tSh > 0) { p.fill(SH[0] + (255 - SH[0]) * (1 - tSh), SH[1] + (255 - SH[1]) * (1 - tSh), SH[2] + (255 - SH[2]) * (1 - tSh)); p.rect(X(i) - 3, by - asc - 2, bw + 6, asc + dsc + 4, 2); }
                if (on) { p.noFill(); p.stroke(INK); p.strokeWeight(1.5); p.rect(X(i) - 3, by - asc - 2, bw + 6, asc + dsc + 4, 2); p.noStroke(); }
                p.fill(cell.weak ? MID : INK); p.textStyle(cell.sh ? p.BOLD : p.NORMAL); if (ln.sz) p.textSize(fs * ln.sz); p.text(ln.t, X(i), by); p.textSize(fs); p.textStyle(p.NORMAL);
                if (ln.g) { p.textSize(fs * 0.85); p.fill(MID); p.text(ln.g, X(i) + ln.gx, by); p.textSize(fs); }
              } else { p.textSize(fs * 0.85); p.fill(MID); p.text(ln.t, X(i), by); p.textSize(fs); }
            });
            p.pop();
            c.hit(X(i) - gap / 2, top, cw + gap, rh, () => { c.markKey = c.markKey === cell.key ? null : cell.key; });
          });
          p.pop();
        }
        y += rh;
      });
      p.stroke(LIGHT); p.strokeWeight(1); p.line(0, y, W, y); p.noStroke();
      return y + lh * 0.6;
    },
  });
  ['24', '25'].forEach(n => { L.sketches[n] = make(n); });
})();
